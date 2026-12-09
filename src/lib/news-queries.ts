import { prisma } from "@/lib/prisma";

export const PUBLIC_ARTICLE_WHERE = {
  status: "PUBLISHED",
  deletedAt: null,
} as const;

export const LATEST_ORDER = [
  { publishedAt: "desc" as const },
  { createdAt: "desc" as const },
];

const HERO_FRESH_HOURS = 36;
const FEED_FRESH_HOURS = 48;
const TRENDING_WINDOW_DAYS = 7;

/**
 * Computes IST-aligned daily and rolling freshness cutoffs so today's news leads the portal
 * while older articles naturally sink down to the archive and Search.
 */
export function getFreshCutoffs(nowMs = Date.now()) {
  const istOffsetMs = 5.5 * 3600 * 1000;
  const istNow = new Date(nowMs + istOffsetMs);
  const istMidnightUtc =
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) -
    istOffsetMs;

  return {
    todayStartUtc: new Date(istMidnightUtc),
    heroFreshCutoff: new Date(nowMs - HERO_FRESH_HOURS * 3600 * 1000),
    feedFreshCutoff: new Date(nowMs - FEED_FRESH_HOURS * 3600 * 1000),
    trendingCutoff: new Date(nowMs - TRENDING_WINDOW_DAYS * 24 * 3600 * 1000),
  };
}

export async function getTrendingArticles(limit = 6) {
  const { trendingCutoff } = getFreshCutoffs();

  const recentPopular = await prisma.article.findMany({
    where: {
      ...PUBLIC_ARTICLE_WHERE,
      OR: [
        { publishedAt: { gte: trendingCutoff } },
        { publishedAt: null, createdAt: { gte: trendingCutoff } },
      ],
    },
    orderBy: [{ views: "desc" }, ...LATEST_ORDER],
    take: limit,
    include: { category: { select: { name: true, slug: true } } },
  });

  if (recentPopular.length >= limit) {
    return recentPopular;
  }

  const seenIds = recentPopular.map((a) => a.id);
  const backfill = await prisma.article.findMany({
    where: {
      ...PUBLIC_ARTICLE_WHERE,
      ...(seenIds.length > 0 ? { id: { notIn: seenIds } } : {}),
    },
    orderBy: LATEST_ORDER,
    take: limit - recentPopular.length,
    include: { category: { select: { name: true, slug: true } } },
  });

  return [...recentPopular, ...backfill];
}

export async function getHomepageFeedData() {
  const { heroFreshCutoff, feedFreshCutoff } = getFreshCutoffs();

  const [freshFeatured, newestArticles, totalPublishedCount, mpCityCategories] =
    await Promise.all([
      prisma.article.findMany({
        where: {
          ...PUBLIC_ARTICLE_WHERE,
          isFeatured: true,
          OR: [
            { publishedAt: { gte: heroFreshCutoff } },
            { publishedAt: null, createdAt: { gte: heroFreshCutoff } },
          ],
        },
        orderBy: LATEST_ORDER,
        take: 5,
        include: { category: { select: { name: true, slug: true } } },
      }),
      prisma.article.findMany({
        where: PUBLIC_ARTICLE_WHERE,
        orderBy: LATEST_ORDER,
        take: 25,
        include: { category: { select: { name: true, slug: true } } },
      }),
      prisma.article.count({ where: PUBLIC_ARTICLE_WHERE }),
      prisma.category.findMany({
        where: { parent: { slug: "madhya-pradesh" } },
        orderBy: [{ order: "asc" }, { name: "asc" }],
        include: {
          articles: {
            where: PUBLIC_ARTICLE_WHERE,
            orderBy: LATEST_ORDER,
            take: 4,
            include: { category: { select: { name: true, slug: true } } },
          },
        },
      }),
    ]);

  // Hero scroller showcases top 5 today's/featured stories; Side Stories take #6..#9 when available.
  const rankedPool = [...freshFeatured];
  const rankedIdSet = new Set(rankedPool.map((a) => a.id));
  for (const art of newestArticles) {
    if (rankedPool.length >= 25) break;
    if (!rankedIdSet.has(art.id)) {
      rankedPool.push(art);
      rankedIdSet.add(art.id);
    }
  }

  const cutoffMs = feedFreshCutoff.getTime();
  const isFreshArticle = (a: (typeof newestArticles)[number]) =>
    (a.publishedAt ?? a.createdAt).getTime() >= cutoffMs;

  const rankedFreshCount = rankedPool.filter(isFreshArticle).length;

  const heroPool = rankedPool.slice(0, 5);
  // Only give Side Stories separate #6..#9 slots when enough fresh stories remain for Latest News below.
  const useDistinctSide = rankedFreshCount >= 10 || rankedFreshCount === 0;
  const extraSide = useDistinctSide ? rankedPool.slice(5, 9) : [];
  const sideStories = extraSide.length >= 2 ? extraSide : heroPool.slice(1, 5);

  const displayedHeroIds = Array.from(
    new Set([...heroPool.map((a) => a.id), ...sideStories.map((a) => a.id)])
  );
  const displayedHeroSet = new Set(displayedHeroIds);

  const remainingPool = rankedPool.filter((a) => !displayedHeroSet.has(a.id));
  const freshFeed = remainingPool.filter(isFreshArticle);

  // When any fresh articles remain beyond Hero/Side, show ONLY fresh news initially;
  // older articles stay below behind "Load More (Archive)" and Search.
  const initialFeed =
    freshFeed.length >= 1
      ? freshFeed.slice(0, 10)
      : remainingPool.slice(0, 10);

  const heroIds = displayedHeroIds;
  const feedTotalCount = Math.max(0, totalPublishedCount - heroIds.length);
  const hasOlderHidden =
    freshFeed.length >= 1 && feedTotalCount > initialFeed.length;

  // Sort MP cities dynamically by their freshest published story so active cities lead.
  const cityCategories = mpCityCategories
    .filter((c) => c.articles.length > 0)
    .sort((a, b) => {
      const aTime = (a.articles[0].publishedAt ?? a.articles[0].createdAt).getTime();
      const bTime = (b.articles[0].publishedAt ?? b.articles[0].createdAt).getTime();
      return bTime - aTime;
    })
    .slice(0, 6);

  return {
    heroPool,
    sideStories,
    heroIds,
    initialFeed,
    feedTotalCount,
    freshCount: freshFeed.length,
    hasOlderHidden,
    cityCategories,
  };
}

export async function getNavData() {
  const { feedFreshCutoff, todayStartUtc } = getFreshCutoffs();

  const [categories, tickerItems, freshBreaking, todayLatest, settings] =
    await Promise.all([
      prisma.category.findMany({
        orderBy: [{ order: "asc" }, { name: "asc" }],
        include: {
          children: {
            orderBy: [{ order: "asc" }, { name: "asc" }],
          },
        },
      }),
      prisma.tickerItem.findMany({
        where: { isActive: true },
        orderBy: { order: "asc" },
        take: 8,
      }),
      prisma.article.findMany({
        where: {
          ...PUBLIC_ARTICLE_WHERE,
          isBreaking: true,
          OR: [
            { publishedAt: { gte: feedFreshCutoff } },
            { publishedAt: null, createdAt: { gte: feedFreshCutoff } },
          ],
        },
        orderBy: LATEST_ORDER,
        take: 6,
        select: { id: true, title: true, slug: true },
      }),
      prisma.article.findMany({
        where: {
          ...PUBLIC_ARTICLE_WHERE,
          OR: [
            { publishedAt: { gte: todayStartUtc } },
            { publishedAt: null, createdAt: { gte: todayStartUtc } },
          ],
        },
        orderBy: LATEST_ORDER,
        take: 5,
        select: { id: true, title: true, slug: true },
      }),
      prisma.setting.findMany({
        where: { key: { in: ["siteName", "siteTagline", "adsEnabled"] } },
      }),
    ]);

  const settingsMap = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  const topCategories = categories.filter((c) => !c.parentId);
  const mpCategory = topCategories.find((c) => c.slug === "madhya-pradesh");
  const mpCities = mpCategory?.children ?? [];

  const tickerLines: Array<{ id: string; text: string; url: string }> = [];
  const seenUrls = new Set<string>();

  const pushTickerLine = (item: { id: string; text: string; url: string }) => {
    if (!item.text.trim() || (item.url !== "#" && seenUrls.has(item.url))) return;
    if (item.url !== "#") seenUrls.add(item.url);
    tickerLines.push(item);
  };

  for (const a of freshBreaking) {
    pushTickerLine({ id: `brk-${a.id}`, text: a.title, url: `/news/${a.slug}` });
  }
  for (const a of todayLatest) {
    pushTickerLine({ id: `today-${a.id}`, text: a.title, url: `/news/${a.slug}` });
  }
  for (const t of tickerItems) {
    pushTickerLine({ id: t.id, text: t.text, url: t.url || "#" });
  }

  return {
    topCategories,
    mpCities,
    tickerLines: tickerLines.slice(0, 12),
    siteName: settingsMap.siteName || "धमाका 24*7",
    siteTagline: settingsMap.siteTagline || "मध्य प्रदेश, देश और दुनिया की ताजा खबरें",
    adsEnabled: settingsMap.adsEnabled !== "false",
  };
}

export function formatTimeAgo(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "अभी";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} मिनट पहले`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} घंटे पहले`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} दिन पहले`;
  return date.toLocaleDateString("hi-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Splits sanitized article HTML after paragraphs so in-article AdSlots can be
 * injected cleanly after paragraph 2 and paragraph 5.
 */
export function splitHtmlAtParagraphs(html: string): {
  part1: string;
  part2: string;
  part3: string;
} {
  const parts = html.split(/(<\/p>)/i);
  let pCount = 0;
  let split1 = -1;
  let split2 = -1;

  for (let i = 0; i < parts.length; i++) {
    if (parts[i].toLowerCase() === "</p>") {
      pCount++;
      if (pCount === 2) split1 = i + 1;
      if (pCount === 5) split2 = i + 1;
    }
  }

  if (split1 === -1) {
    return { part1: html, part2: "", part3: "" };
  }
  if (split2 === -1) {
    return {
      part1: parts.slice(0, split1).join(""),
      part2: parts.slice(split1).join(""),
      part3: "",
    };
  }
  return {
    part1: parts.slice(0, split1).join(""),
    part2: parts.slice(split1, split2).join(""),
    part3: parts.slice(split2).join(""),
  };
}
