import { uploadImageBuffer, uploadVideoBuffer } from "@/lib/storage";
import { parseRenderableVideo } from "@/lib/article-gallery";

const PRIVATE_HOST_RE = /^(localhost|.*\.local|.*\.internal)$/i;
const NOISE_IMAGE_RE =
  /(?:^|[/._-])(logo|favicon|icon|avatar|badge|sprite|1x1|pixel|spacer|blank|loader|spinner|placeholder|ads?|doubleclick|googlesyndication)(?:[/._-]|$)/i;
const TRACKER_OR_STREAM_VIDEO_RE = /(?:live[-_]?tv|nyd-xznCpJc|playlist\.m3u8)/i;

const MIN_IMAGE_BYTES = 5_000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;

function isSafeHttpUrlBasic(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (!host || !host.includes(".") || PRIVATE_HOST_RE.test(host)) return false;
    if (/^(127\.|10\.|192\.168\.|0\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeHtmlAttr(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function resolveAbsoluteUrl(candidate: string, baseUrl?: string): string | null {
  const cleaned = decodeHtmlAttr(candidate);
  if (!cleaned || cleaned.startsWith("data:") || cleaned.startsWith("javascript:")) return null;
  try {
    const resolved = baseUrl ? new URL(cleaned, baseUrl).toString() : new URL(cleaned).toString();
    return isSafeHttpUrlBasic(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

function extractAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = tag.match(re);
  return m ? decodeHtmlAttr(m[1] ?? m[2] ?? "") : null;
}

/**
 * Extracts raw image and video URLs embedded in a single RSS/Atom <item> or <entry> block.
 */
export function extractMediaFromRssItemBlock(
  block: string,
  baseUrl?: string
): { imageUrls: string[]; videoUrls: string[] } {
  const images = new Set<string>();
  const videos = new Set<string>();

  const mediaTags = block.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi) ?? [];
  for (const tag of mediaTags) {
    const rawUrl = extractAttr(tag, "url");
    if (!rawUrl) continue;
    const abs = resolveAbsoluteUrl(rawUrl, baseUrl);
    if (!abs) continue;

    const mime = (extractAttr(tag, "type") ?? "").toLowerCase();
    const medium = (extractAttr(tag, "medium") ?? "").toLowerCase();

    if (mime.startsWith("video/") || medium === "video" || /\.(mp4|webm|m4v)(?:\?|$)/i.test(abs)) {
      videos.add(abs);
    } else if (!NOISE_IMAGE_RE.test(abs)) {
      images.add(abs);
    }
  }

  // Extract inline <img src="..."> inside RSS description/content XML (including CDATA)
  const imgTags = block.match(/<img\b[^>]+>/gi) ?? [];
  for (const tag of imgTags) {
    const rawSrc = extractAttr(tag, "src") || extractAttr(tag, "data-src");
    if (!rawSrc) continue;
    const abs = resolveAbsoluteUrl(rawSrc, baseUrl);
    if (abs && !NOISE_IMAGE_RE.test(abs)) {
      images.add(abs);
    }
  }

  return {
    imageUrls: Array.from(images).slice(0, 8),
    videoUrls: Array.from(videos).slice(0, 4),
  };
}

function collectJsonLdMedia(
  node: unknown,
  images: Set<string>,
  videos: Set<string>,
  baseUrl: string
) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdMedia(item, images, videos, baseUrl);
    return;
  }

  const obj = node as Record<string, unknown>;
  const typeVal = String(obj["@type"] ?? "").toLowerCase();

  if (typeVal.includes("videoobject")) {
    for (const field of ["contentUrl", "embedUrl"]) {
      if (typeof obj[field] === "string") {
        const abs = resolveAbsoluteUrl(obj[field] as string, baseUrl);
        if (abs && !TRACKER_OR_STREAM_VIDEO_RE.test(abs)) videos.add(abs);
      }
    }
  }

  if (obj.image !== undefined) {
    const imgEntries = Array.isArray(obj.image) ? obj.image : [obj.image];
    for (const entry of imgEntries) {
      const candidate =
        typeof entry === "string"
          ? entry
          : typeof entry === "object" && entry !== null
            ? (entry as { url?: unknown }).url
            : null;
      if (typeof candidate === "string") {
        const abs = resolveAbsoluteUrl(candidate, baseUrl);
        if (abs && !NOISE_IMAGE_RE.test(abs)) images.add(abs);
      }
    }
  }

  for (const key of ["@graph", "mainEntity", "video", "associatedMedia"]) {
    if (obj[key]) collectJsonLdMedia(obj[key], images, videos, baseUrl);
  }
}

/**
 * Extracts high-res story images and story-specific videos from an HTML news article page.
 */
export function extractMediaFromHtml(
  html: string,
  pageUrl: string
): { imageUrls: string[]; videoUrls: string[] } {
  const images = new Set<string>();
  const videos = new Set<string>();

  // 1. OpenGraph & Twitter Card meta tags
  const metaTags = html.match(/<meta\b[^>]+>/gi) ?? [];
  for (const tag of metaTags) {
    const prop = (extractAttr(tag, "property") || extractAttr(tag, "name") || "").toLowerCase();
    const content = extractAttr(tag, "content");
    if (!content) continue;
    const abs = resolveAbsoluteUrl(content, pageUrl);
    if (!abs) continue;

    if (
      prop === "og:image:secure_url" ||
      prop === "og:image" ||
      prop === "og:image:url" ||
      prop === "twitter:image" ||
      prop === "twitter:image:src"
    ) {
      if (!NOISE_IMAGE_RE.test(abs)) images.add(abs);
    } else if (
      prop === "og:video:secure_url" ||
      prop === "og:video:url" ||
      prop === "og:video" ||
      prop === "twitter:player:stream" ||
      (prop === "twitter:player" && Boolean(parseRenderableVideo(abs)))
    ) {
      if (!TRACKER_OR_STREAM_VIDEO_RE.test(abs)) videos.add(abs);
    }
  }

  // 2. JSON-LD NewsArticle / VideoObject structured data
  const jsonLdBlocks =
    html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of jsonLdBlocks.slice(0, 6)) {
    const inner = block.replace(/^<script[^>]*>|<\/script>$/gi, "").trim();
    try {
      const parsed = JSON.parse(inner) as unknown;
      collectJsonLdMedia(parsed, images, videos, pageUrl);
    } catch {
      // ignore malformed third-party JSON-LD
    }
  }

  // 3. Scoped <article> / <main> tags ONLY (never sidebars, navbars, or global scripts)
  const articleMatch =
    html.match(/<article\b[^>]*>[\s\S]*?<\/article>/i)?.[0] ||
    html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0] ||
    "";

  if (articleMatch) {
    const cleanScope = articleMatch
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<aside\b[\s\S]*?<\/aside>/gi, " ");

    // Story photos inside article body
    const inlineImgs = cleanScope.match(/<img\b[^>]+>/gi) ?? [];
    for (const img of inlineImgs) {
      const wRaw = extractAttr(img, "width");
      if (wRaw && Number.parseInt(wRaw, 10) > 0 && Number.parseInt(wRaw, 10) < 200) continue;
      const rawSrc =
        extractAttr(img, "data-src") ||
        extractAttr(img, "data-original") ||
        extractAttr(img, "src");
      if (!rawSrc) continue;
      const abs = resolveAbsoluteUrl(rawSrc, pageUrl);
      if (abs && !NOISE_IMAGE_RE.test(abs)) {
        images.add(abs);
      }
    }

    // Native <video> and <source> tags inside article body
    const videoSrcTags = cleanScope.match(/<(?:video|source)\b[^>]+>/gi) ?? [];
    for (const tag of videoSrcTags) {
      const rawSrc =
        extractAttr(tag, "src") ||
        extractAttr(tag, "data-src") ||
        extractAttr(tag, "data-lazy-src");
      if (!rawSrc) continue;
      const abs = resolveAbsoluteUrl(rawSrc, pageUrl);
      if (abs && !TRACKER_OR_STREAM_VIDEO_RE.test(abs)) videos.add(abs);
    }

    // Story-embedded YouTube/Vimeo iframes & links inside article body
    const iframes = cleanScope.match(/<(?:iframe|lite-youtube|amp-youtube)\b[^>]+>/gi) ?? [];
    for (const tag of iframes) {
      const rawSrc =
        extractAttr(tag, "src") ||
        extractAttr(tag, "data-src") ||
        extractAttr(tag, "data-lazy-src");
      const ytId = extractAttr(tag, "videoid") || extractAttr(tag, "data-videoid");
      const resolvedCandidate = rawSrc
        ? resolveAbsoluteUrl(rawSrc, pageUrl)
        : ytId && /^[A-Za-z0-9_-]{6,20}$/.test(ytId)
          ? `https://www.youtube.com/embed/${ytId}`
          : null;
      if (
        resolvedCandidate &&
        !TRACKER_OR_STREAM_VIDEO_RE.test(resolvedCandidate) &&
        parseRenderableVideo(resolvedCandidate)
      ) {
        videos.add(resolvedCandidate);
      }
    }

    const directEmbedMatches =
      cleanScope.match(
        /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/|player\.vimeo\.com\/video\/)[A-Za-z0-9_-]{6,}/gi
      ) ?? [];
    for (const rawEmbed of directEmbedMatches.slice(0, 4)) {
      if (!TRACKER_OR_STREAM_VIDEO_RE.test(rawEmbed) && parseRenderableVideo(rawEmbed)) {
        videos.add(rawEmbed);
      }
    }
  }

  return {
    imageUrls: Array.from(images).slice(0, 10),
    videoUrls: Array.from(videos).slice(0, 4),
  };
}

async function fetchPublicPageHtml(pageUrl: string): Promise<{ html: string; finalUrl: string } | null> {
  if (!isSafeHttpUrlBasic(pageUrl)) return null;
  try {
    const res = await fetch(pageUrl, {
      signal: AbortSignal.timeout(5500),
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });
    if (!res.ok || !res.url || !isSafeHttpUrlBasic(res.url)) return null;
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!ct.includes("text/html") && !ct.includes("application/xhtml")) return null;
    const html = await res.text();
    return { html: html.slice(0, 350_000), finalUrl: res.url };
  } catch {
    return null;
  }
}

async function downloadBinarySafe(
  url: string,
  allowedPrefix: "image/" | "video/",
  minBytes: number,
  maxBytes: number
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!isSafeHttpUrlBasic(url)) return null;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(allowedPrefix === "video/" ? 12_000 : 6_000),
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; Dhamaka24x7Bot/1.0)",
      },
      cache: "no-store",
    });
    if (!res.ok || !isSafeHttpUrlBasic(res.url)) return null;

    const rawCt = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const contentLenHeader = Number.parseInt(res.headers.get("content-length") ?? "0", 10);
    if (contentLenHeader > maxBytes) return null;

    let mimeType = rawCt;
    if (mimeType === "image/jpg") mimeType = "image/jpeg";
    if (!mimeType.startsWith(allowedPrefix)) {
      if (allowedPrefix === "image/" && /\.(?:jpe?g)(?:\?|$)/i.test(url)) mimeType = "image/jpeg";
      else if (allowedPrefix === "image/" && /\.png(?:\?|$)/i.test(url)) mimeType = "image/png";
      else if (allowedPrefix === "image/" && /\.webp(?:\?|$)/i.test(url)) mimeType = "image/webp";
      else if (allowedPrefix === "video/" && /\.mp4(?:\?|$)/i.test(url)) mimeType = "video/mp4";
      else if (allowedPrefix === "video/" && /\.webm(?:\?|$)/i.test(url)) mimeType = "video/webm";
      else return null;
    }

    if (
      allowedPrefix === "image/" &&
      mimeType !== "image/jpeg" &&
      mimeType !== "image/png" &&
      mimeType !== "image/webp"
    ) {
      return null;
    }
    if (
      allowedPrefix === "video/" &&
      mimeType !== "video/mp4" &&
      mimeType !== "video/webm"
    ) {
      return null;
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < minBytes || buf.byteLength > maxBytes) return null;

    return { buffer: buf, mimeType };
  } catch {
    return null;
  }
}

export interface UploadedClusterMedia {
  featuredImage: string | null;
  galleryImages: Array<{ url: string; caption?: string }>;
  videoUrl: string | null;
  sourcePhotoCount: number;
  hasVideo: boolean;
}

/**
 * Fetches photos and video embeds/clips directly from verified news source URLs and RSS feeds,
 * uploading downloaded photos (up to 4) and MP4/WebM clips into site storage cleanly.
 */
export async function extractAndUploadClusterMedia(input: {
  title: string;
  publisherCaption?: string;
  rssImageUrls: string[];
  rssVideoUrls: string[];
  sourcePageUrls: string[];
}): Promise<UploadedClusterMedia> {
  const imgCandidates = new Set<string>(input.rssImageUrls.filter(isSafeHttpUrlBasic));
  const vidCandidates = new Set<string>(input.rssVideoUrls.filter(isSafeHttpUrlBasic));

  // Prioritize direct publisher article URLs before aggregator wrapper links
  const sortedPages = Array.from(new Set(input.sourcePageUrls.filter(isSafeHttpUrlBasic)))
    .sort((a, b) => {
      const aWrapper = a.includes("news.google.com") ? 1 : 0;
      const bWrapper = b.includes("news.google.com") ? 1 : 0;
      return aWrapper - bWrapper;
    })
    .slice(0, 3);

  const fetchedPages = await Promise.all(sortedPages.map((u) => fetchPublicPageHtml(u)));
  for (const page of fetchedPages) {
    if (!page) continue;
    const extracted = extractMediaFromHtml(page.html, page.finalUrl);
    for (const img of extracted.imageUrls) imgCandidates.add(img);
    for (const vid of extracted.videoUrls) vidCandidates.add(vid);
  }

  // Download & upload up to 4 real photos from the news sources into site storage/Cloudinary
  const uploadedPhotos: string[] = [];
  const seenKeys = new Set<string>();
  for (const imgUrl of Array.from(imgCandidates).slice(0, 10)) {
    if (uploadedPhotos.length >= 4) break;
    const baseKey = imgUrl.split("?")[0];
    if (seenKeys.has(baseKey)) continue;
    seenKeys.add(baseKey);

    const binary = await downloadBinarySafe(imgUrl, "image/", MIN_IMAGE_BYTES, MAX_IMAGE_BYTES);
    if (!binary) continue;

    try {
      const uploaded = await uploadImageBuffer(binary.buffer, binary.mimeType, input.title);
      uploadedPhotos.push(uploaded.url);
    } catch {
      // ignore single image storage failure and try next candidate
    }
  }

  // Upload direct MP4/WebM source clip if <= 20MB, else store normalized YouTube/Vimeo/MP4 embed URL
  let finalVideoUrl: string | null = null;
  for (const vidUrl of Array.from(vidCandidates)) {
    if (finalVideoUrl) break;
    const parsed = parseRenderableVideo(vidUrl);
    if (parsed?.kind === "iframe") {
      finalVideoUrl = parsed.url;
      break;
    }
    if (/\.(mp4|webm|m4v)(?:\?|$)/i.test(vidUrl)) {
      const binary = await downloadBinarySafe(vidUrl, "video/", 50_000, MAX_VIDEO_BYTES);
      if (binary) {
        try {
          const uploaded = await uploadVideoBuffer(binary.buffer, binary.mimeType, input.title);
          finalVideoUrl = uploaded.url;
          break;
        } catch {
          // fall back to verified direct https video URL
        }
      }
      if (parsed?.kind === "video") {
        finalVideoUrl = parsed.url;
        break;
      }
    }
  }

  const featuredImage = uploadedPhotos[0] ?? null;
  const galleryImages = uploadedPhotos.slice(1).map((url, idx) => ({
    url,
    caption: input.publisherCaption
      ? `${input.publisherCaption} — फ़ोटो ${idx + 2}`
      : undefined,
  }));

  return {
    featuredImage,
    galleryImages,
    videoUrl: finalVideoUrl,
    sourcePhotoCount: uploadedPhotos.length,
    hasVideo: Boolean(finalVideoUrl),
  };
}
