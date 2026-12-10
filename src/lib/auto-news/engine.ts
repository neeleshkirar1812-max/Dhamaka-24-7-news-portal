import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { aiFactCheckAndWriteNews, generateEditorialImage, getAiStatus } from "@/lib/ai";
import { uploadImageBuffer } from "@/lib/storage";
import { serializeGalleryImages } from "@/lib/article-gallery";
import { slugify } from "@/lib/slugify";
import { extractAndUploadClusterMedia } from "./media";
import {
  fetchClusteredNewsForTopic,
  isSafePublicHttpUrl,
  tokenOverlapSimilarity,
  type FeedCluster,
} from "./feeds";
import { ensureDefaultAutoNewsTopics, getAutoNewsConfig } from "./topics";

export interface AutoNewsRunOptions {
  topicId?: string;
  maxItems?: number;
  force?: boolean;
  trigger?: "admin" | "cron" | "scheduler" | "daemon";
}

export interface AutoNewsRunItemResult {
  topicName: string;
  scope: string;
  headline: string;
  verification: string;
  confidence: number;
  outcome: string;
  articleId?: string;
  articleSlug?: string;
  sourcePhotoCount?: number;
  hasVideo?: boolean;
  reason?: string;
}

export interface AutoNewsRunSummary {
  ok: boolean;
  skippedReason?: string;
  processed: number;
  published: number;
  drafts: number;
  rejected: number;
  duplicatesSkipped: number;
  results: AutoNewsRunItemResult[];
}

async function acquireLock(): Promise<boolean> {
  const now = Date.now();
  const row = await prisma.setting.findUnique({ where: { key: "autoNewsLockUntil" } });
  const existingUntil = row ? Number.parseInt(row.value, 10) || 0 : 0;
  if (existingUntil > now) return false;

  await prisma.setting.upsert({
    where: { key: "autoNewsLockUntil" },
    update: { value: String(now + 260_000) },
    create: { key: "autoNewsLockUntil", value: String(now + 260_000) },
  });
  return true;
}

async function releaseLock(): Promise<void> {
  await prisma.setting
    .upsert({
      where: { key: "autoNewsLockUntil" },
      update: { value: "0" },
      create: { key: "autoNewsLockUntil", value: "0" },
    })
    .catch(() => {});
}

async function ensureUniqueArticleSlug(baseSlug: string): Promise<string> {
  const cleaned = baseSlug.slice(0, 90) || `news-${Date.now()}`;
  let candidate = cleaned;
  let counter = 1;
  while (await prisma.article.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${cleaned}-${counter}`;
    counter += 1;
  }
  return candidate;
}

async function upsertTagSafe(rawName: string): Promise<string | null> {
  const name = rawName.trim();
  if (!name) return null;
  const tagSlug = slugify(name) || `tag-${Date.now()}`;
  try {
    const tag = await prisma.tag.upsert({
      where: { slug: tagSlug },
      update: {},
      create: { name, slug: tagSlug },
      select: { id: true },
    });
    return tag.id;
  } catch {
    const existing = await prisma.tag.findUnique({
      where: { slug: tagSlug },
      select: { id: true },
    });
    return existing?.id ?? null;
  }
}

async function loadExistingFingerprints() {
  const [recentArticles, recentLogs] = await Promise.all([
    prisma.article.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 250,
      select: { title: true, sourceUrls: true },
    }),
    prisma.autoNewsLog.findMany({
      where: { outcome: { in: ["PUBLISHED", "DRAFT", "REJECTED"] } },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { headline: true, sourcesJson: true },
    }),
  ]);

  const seenUrls = new Set<string>();
  const seenTitles: string[] = [];

  for (const a of recentArticles) {
    seenTitles.push(a.title);
    if (a.sourceUrls) {
      try {
        const parsed = JSON.parse(a.sourceUrls) as Array<{ url?: string }>;
        for (const s of parsed) {
          if (s.url) seenUrls.add(s.url.split("?")[0]);
        }
      } catch {
        // ignore invalid json
      }
    }
  }

  for (const l of recentLogs) {
    seenTitles.push(l.headline);
    if (l.sourcesJson) {
      try {
        const parsed = JSON.parse(l.sourcesJson) as Array<{ url?: string }>;
        for (const s of parsed) {
          if (s.url) seenUrls.add(s.url.split("?")[0]);
        }
      } catch {
        // ignore invalid json
      }
    }
  }

  return { seenUrls, seenTitles };
}

function isDuplicateCluster(
  cluster: FeedCluster,
  seenUrls: Set<string>,
  seenTitles: string[]
): boolean {
  const primaryUrlKey = cluster.primary.link.split("?")[0];
  if (seenUrls.has(primaryUrlKey)) return true;

  for (const title of seenTitles) {
    if (tokenOverlapSimilarity(cluster.primary.title, title) >= 0.52) {
      return true;
    }
  }
  return false;
}

/**
 * Runs one end-to-end AI discovery, multi-source fact-checking, drafting, and publishing cycle.
 */
export async function runAutoNewsCycle(
  options: AutoNewsRunOptions = {}
): Promise<AutoNewsRunSummary> {
  await ensureDefaultAutoNewsTopics();
  const [config, aiStatus] = await Promise.all([getAutoNewsConfig(), getAiStatus()]);

  if (!options.force && !config.enabled) {
    return {
      ok: true,
      skippedReason: "Auto News engine is paused in settings.",
      processed: 0,
      published: 0,
      drafts: 0,
      rejected: 0,
      duplicatesSkipped: 0,
      results: [],
    };
  }

  if (!aiStatus.enabled || aiStatus.limitReached) {
    return {
      ok: false,
      skippedReason: !aiStatus.configured
        ? "AI API key missing in Settings."
        : !aiStatus.enabled
          ? "AI assistant is disabled."
          : `Daily AI limit (${aiStatus.dailyLimit}) reached.`,
      processed: 0,
      published: 0,
      drafts: 0,
      rejected: 0,
      duplicatesSkipped: 0,
      results: [],
    };
  }

  const locked = await acquireLock();
  if (!locked) {
    return {
      ok: true,
      skippedReason: "Another Auto News scan is currently running.",
      processed: 0,
      published: 0,
      drafts: 0,
      rejected: 0,
      duplicatesSkipped: 0,
      results: [],
    };
  }

  const summary: AutoNewsRunSummary = {
    ok: true,
    processed: 0,
    published: 0,
    drafts: 0,
    rejected: 0,
    duplicatesSkipped: 0,
    results: [],
  };

  try {
    const startMs = Date.now();
    const softDeadlineMs =
      options.trigger === "daemon" || options.trigger === "scheduler" ? 240_000 : 35_000;

    const topics = options.topicId
      ? await prisma.autoNewsTopic.findMany({
          where: { id: options.topicId },
          include: { category: { select: { id: true, name: true, slug: true } } },
        })
      : await prisma.autoNewsTopic.findMany({
          where: { isActive: true },
          include: { category: { select: { id: true, name: true, slug: true } } },
        });

    // Explicitly sort null/unscanned topics FIRST across both SQLite and PostgreSQL (avoid Postgres NULLS LAST)
    topics.sort((a, b) => {
      const aTime = a.lastRunAt ? a.lastRunAt.getTime() : 0;
      const bTime = b.lastRunAt ? b.lastRunAt.getTime() : 0;
      if (aTime !== bTime) return aTime - bTime;
      return b.priority - a.priority;
    });

    if (topics.length === 0) {
      summary.skippedReason = "No active topics/cities selected.";
      return summary;
    }

    const defaultAllCount = Math.max(config.maxPerRun, topics.length * 2);
    const targetLimit = Math.min(80, Math.max(1, options.maxItems ?? defaultAllCount));

    const { seenUrls, seenTitles } = await loadExistingFingerprints();

    // Batch-fetch RSS feeds across every active listed topic (4 topics concurrently)
    const topicClusters: Array<{ topic: (typeof topics)[number]; clusters: FeedCluster[] }> = [];
    for (let i = 0; i < topics.length; i += 4) {
      const batch = topics.slice(i, i + 4);
      const batchRes = await Promise.all(
        batch.map(async (topic) => ({
          topic,
          clusters: await fetchClusteredNewsForTopic(topic),
        }))
      );
      topicClusters.push(...batchRes);
    }

    // Build round-robin candidate queue across ALL topics so every listed region & category gets bulk fresh stories
    const perTopicCap = options.topicId
      ? targetLimit
      : Math.max(4, Math.ceil(targetLimit / Math.max(1, topics.length)) + 3);

    const topicPools = topicClusters.map(({ topic, clusters }) => {
      const fresh: FeedCluster[] = [];
      for (const cluster of clusters) {
        if (fresh.length >= perTopicCap) break;
        if (isDuplicateCluster(cluster, seenUrls, seenTitles)) {
          summary.duplicatesSkipped += 1;
          continue;
        }
        seenUrls.add(cluster.primary.link.split("?")[0]);
        seenTitles.push(cluster.primary.title);
        fresh.push(cluster);
      }
      return { topic, fresh, index: 0 };
    });

    const queuedJobs: Array<{ topic: (typeof topics)[number]; cluster: FeedCluster }> = [];
    while (queuedJobs.length < targetLimit) {
      let pickedInWave = false;
      for (const pool of topicPools) {
        if (queuedJobs.length >= targetLimit) break;
        if (pool.index < pool.fresh.length) {
          queuedJobs.push({ topic: pool.topic, cluster: pool.fresh[pool.index] });
          pool.index += 1;
          pickedInWave = true;
        }
      }
      if (!pickedInWave) break;
    }

    const touchedTopicIds = new Set<string>(
      topicPools.filter((p) => p.fresh.length === 0).map((p) => p.topic.id)
    );
    const revalidatedSlugs = new Set<string>();
    const revalidatedCategorySlugs = new Set<string>();

    let cursor = 0;
    let rateLimited = false;

    async function processNextJob(): Promise<void> {
      while (true) {
        if (rateLimited || Date.now() - startMs > softDeadlineMs) return;
        const idx = cursor;
        cursor += 1;
        if (idx >= queuedJobs.length) return;

        const { topic, cluster } = queuedJobs[idx];
        touchedTopicIds.add(topic.id);
        summary.processed += 1;

        try {
          const verified = await aiFactCheckAndWriteNews({
            scope: topic.scope,
            regionName: topic.name,
            primaryHeadline: cluster.primary.title,
            primarySummary: cluster.primary.summary,
            primaryUrl: cluster.primary.link,
            primaryPublisher: cluster.primary.publisher,
            publishedAt: cluster.primary.publishedAt?.toISOString(),
            relatedReports: cluster.supporting.map((s) => ({
              publisher: s.publisher,
              title: s.title,
              summary: s.summary,
              url: s.link,
            })),
          });

          // Combine verified AI sources + discovered cluster URLs cleanly
          const combinedSources = new Map<string, { publisher: string; title: string; url: string }>();
          for (const s of verified.verifiedSources) {
            if (isSafePublicHttpUrl(s.url)) {
              combinedSources.set(s.url, s);
            }
          }
          if (isSafePublicHttpUrl(cluster.primary.link)) {
            combinedSources.set(cluster.primary.link, {
              publisher: cluster.primary.publisher,
              title: cluster.primary.title,
              url: cluster.primary.link,
            });
          }
          for (const sup of cluster.supporting) {
            if (isSafePublicHttpUrl(sup.link)) {
              combinedSources.set(sup.link, {
                publisher: sup.publisher,
                title: sup.title,
                url: sup.link,
              });
            }
          }
          const sourcesList = Array.from(combinedSources.values()).slice(0, 6);
          const sourcesJson = JSON.stringify(sourcesList);

          // Check duplicate against generated Hindi title as well
          const duplicateHindiTitle = seenTitles.some(
            (t) => t !== cluster.primary.title && tokenOverlapSimilarity(verified.title, t) >= 0.65
          );
          if (duplicateHindiTitle) {
            summary.duplicatesSkipped += 1;
            await prisma.autoNewsLog.create({
              data: {
                topicId: topic.id,
                headline: verified.title,
                scope: topic.scope,
                cityOrRegion: topic.name,
                verification: "DUPLICATE",
                confidence: verified.confidence,
                outcome: "SKIPPED",
                reason: "Matched recently published Hindi article title.",
                sourcesJson,
              },
            });
            summary.results.push({
              topicName: topic.name,
              scope: topic.scope,
              headline: verified.title,
              verification: "DUPLICATE",
              confidence: verified.confidence,
              outcome: "SKIPPED",
              reason: "Duplicate headline skipped",
            });
            continue;
          }

          // Fact-check rejection gate for DISPUTED/fake stories
          if (verified.verification === "DISPUTED" || verified.confidence < 40) {
            summary.rejected += 1;
            await prisma.autoNewsLog.create({
              data: {
                topicId: topic.id,
                headline: verified.title || cluster.primary.title,
                scope: topic.scope,
                cityOrRegion: topic.name,
                verification: "DISPUTED",
                confidence: verified.confidence,
                outcome: "REJECTED",
                reason: verified.factCheckNotes,
                sourcesJson,
              },
            });
            summary.results.push({
              topicName: topic.name,
              scope: topic.scope,
              headline: verified.title || cluster.primary.title,
              verification: "DISPUTED",
              confidence: verified.confidence,
              outcome: "REJECTED",
              reason: verified.factCheckNotes,
            });
            continue;
          }

          const shouldPublish =
            config.autoPublish &&
            verified.verification === "VERIFIED" &&
            verified.confidence >= config.minScore;

          const status = shouldPublish ? "PUBLISHED" : "DRAFT";

          // Upload real photos & videos from the news sources (with AI illustration fallback if none found)
          const rssImageUrls = [
            ...(cluster.primary.imageUrls ?? []),
            ...cluster.supporting.flatMap((s) => s.imageUrls ?? []),
          ];
          const rssVideoUrls = [
            ...(cluster.primary.videoUrls ?? []),
            ...cluster.supporting.flatMap((s) => s.videoUrls ?? []),
          ];
          const sourcePageUrls = [
            ...sourcesList.map((s) => s.url),
            cluster.primary.link,
            ...cluster.supporting.map((s) => s.link),
          ];

          const extractedMedia = await extractAndUploadClusterMedia({
            title: verified.title,
            publisherCaption: `${topic.name} — ${cluster.primary.publisher}`,
            rssImageUrls,
            rssVideoUrls,
            sourcePageUrls,
          });

          let featuredImageUrl: string | null = extractedMedia.featuredImage;
          if (!featuredImageUrl && config.generateImage && verified.imagePrompt) {
            const generatedImg = await generateEditorialImage(verified.imagePrompt);
            if (generatedImg) {
              try {
                const uploaded = await uploadImageBuffer(
                  generatedImg.buffer,
                  generatedImg.mimeType,
                  verified.title
                );
                featuredImageUrl = uploaded.url;
              } catch {
                featuredImageUrl = null;
              }
            }
          }

          const galleryImagesJson = serializeGalleryImages(extractedMedia.galleryImages);
          let uniqueSlug = await ensureUniqueArticleSlug(verified.slug);

          // Resolve tags cleanly without parallel unique collisions
          const tagConnects: { tagId: string }[] = [];
          for (const rawTag of verified.tags.slice(0, 6)) {
            const tagId = await upsertTagSafe(rawTag);
            if (tagId) tagConnects.push({ tagId });
          }

          const buildCreateData = (slugValue: string) => ({
            title: verified.title,
            slug: slugValue,
            subtitle: verified.subtitle || null,
            excerpt: verified.excerpt,
            content: verified.contentHtml,
            featuredImage: featuredImageUrl,
            galleryImages: galleryImagesJson,
            videoUrl: extractedMedia.videoUrl,
            imageAlt: featuredImageUrl ? verified.title : null,
            imageCaption: featuredImageUrl
              ? extractedMedia.sourcePhotoCount > 0
                ? `${topic.name} — स्रोत: ${cluster.primary.publisher}`
                : `${topic.name} — AI संपादकीय चित्र`
              : null,
            status,
            isBreaking: status === "PUBLISHED" ? Boolean(verified.isBreaking) : false,
            isFeatured: false,
            authorName: "धमाका 24*7 AI न्यूज़ डेस्क",
            categoryId: topic.categoryId,
            metaTitle: verified.metaTitle.slice(0, 100),
            metaDescription: verified.metaDescription.slice(0, 220),
            aiSummary: verified.aiSummaryText,
            aiAssisted: true,
            factCheckStatus: verified.verification,
            factCheckScore: verified.confidence,
            factCheckNotes: verified.factCheckNotes,
            sourceUrls: sourcesJson,
            publishedAt: status === "PUBLISHED" ? new Date() : null,
            tags: { create: tagConnects },
          });

          let createdArticle;
          try {
            createdArticle = await prisma.article.create({ data: buildCreateData(uniqueSlug) });
          } catch {
            uniqueSlug = `${uniqueSlug.slice(0, 78)}-${Date.now().toString(36)}`;
            createdArticle = await prisma.article.create({ data: buildCreateData(uniqueSlug) });
          }

          seenTitles.push(createdArticle.title);

          if (status === "PUBLISHED") {
            summary.published += 1;
            revalidatedSlugs.add(createdArticle.slug);
            revalidatedCategorySlugs.add(topic.category.slug);
          } else {
            summary.drafts += 1;
          }

          const mediaTags: string[] = [];
          if (extractedMedia.sourcePhotoCount > 0) {
            mediaTags.push(`${extractedMedia.sourcePhotoCount} स्रोत फोटो अपलोड`);
          }
          if (extractedMedia.hasVideo) {
            mediaTags.push("वीडियो अटैच्ड");
          }
          const logNotes =
            mediaTags.length > 0
              ? `${verified.factCheckNotes} (${mediaTags.join(" · ")})`
              : verified.factCheckNotes;

          await prisma.autoNewsLog.create({
            data: {
              topicId: topic.id,
              articleId: createdArticle.id,
              headline: createdArticle.title,
              scope: topic.scope,
              cityOrRegion: topic.name,
              verification: verified.verification,
              confidence: verified.confidence,
              outcome: status,
              reason: logNotes,
              sourcesJson,
            },
          });

          summary.results.push({
            topicName: topic.name,
            scope: topic.scope,
            headline: createdArticle.title,
            verification: verified.verification,
            confidence: verified.confidence,
            outcome: status,
            articleId: createdArticle.id,
            articleSlug: createdArticle.slug,
            sourcePhotoCount: extractedMedia.sourcePhotoCount,
            hasVideo: extractedMedia.hasVideo,
            reason: logNotes,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "AI verification error";
          if (msg.toLowerCase().includes("rate limit") || msg.includes("429")) {
            rateLimited = true;
          }
          await prisma.autoNewsLog.create({
            data: {
              topicId: topic.id,
              headline: cluster.primary.title,
              scope: topic.scope,
              cityOrRegion: topic.name,
              verification: "ERROR",
              confidence: 0,
              outcome: "ERROR",
              reason: msg.slice(0, 500),
            },
          });
          summary.results.push({
            topicName: topic.name,
            scope: topic.scope,
            headline: cluster.primary.title,
            verification: "ERROR",
            confidence: 0,
            outcome: "ERROR",
            reason: msg,
          });
        }
      }
    }

    const workerCount = Math.min(4, queuedJobs.length);
    await Promise.all(Array.from({ length: workerCount }, () => processNextJob()));

    if (touchedTopicIds.size > 0) {
      await prisma.autoNewsTopic.updateMany({
        where: { id: { in: Array.from(touchedTopicIds) } },
        data: { lastRunAt: new Date() },
      });
    }

    if (summary.published > 0) {
      revalidatePath("/");
      for (const slug of revalidatedSlugs) {
        revalidatePath(`/news/${slug}`);
      }
      for (const catSlug of revalidatedCategorySlugs) {
        revalidatePath(`/category/${catSlug}`);
      }
    }

    await prisma.setting.upsert({
      where: { key: "autoNewsLastRunAt" },
      update: { value: new Date().toISOString() },
      create: { key: "autoNewsLastRunAt", value: new Date().toISOString() },
    });

    return summary;
  } finally {
    await releaseLock();
  }
}
