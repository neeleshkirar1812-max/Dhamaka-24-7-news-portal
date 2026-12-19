import net from "node:net";
import { stripHtml } from "@/lib/sanitize";
import { extractMediaFromRssItemBlock } from "./media";

export interface FeedItem {
  title: string;
  link: string;
  publisher: string;
  summary: string;
  publishedAt?: Date;
  imageUrls: string[];
  videoUrls: string[];
}

export interface FeedCluster {
  primary: FeedItem;
  supporting: FeedItem[];
}

const PRIVATE_HOSTNAME_RE = /^(localhost|.*\.local|.*\.internal)$/i;

/**
 * Validates that a custom RSS or source URL targets a public http/https host (SSRF protection).
 */
export function isSafePublicHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (!host || PRIVATE_HOSTNAME_RE.test(host)) return false;

    const ipVersion = net.isIP(host);
    if (ipVersion === 4) {
      const [a, b] = host.split(".").map(Number);
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      ) {
        return false;
      }
    } else if (ipVersion === 6) {
      if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
        return false;
      }
    } else if (!host.includes(".")) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

function decodeXmlEntities(raw: string): string {
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const decoded = withoutCdata
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return stripHtml(decoded);
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1]) : "";
}

function extractAtomLink(block: string): string {
  const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*\/?>/i);
  if (hrefMatch?.[1]) return hrefMatch[1].replace(/&amp;/g, "&").trim();
  return extractTag(block, "link").replace(/&amp;/g, "&").trim();
}

function cleanHeadline(rawTitle: string): { title: string; inferredPublisher?: string } {
  // Google News appends " - Publisher Name" to headlines
  const idx = rawTitle.lastIndexOf(" - ");
  if (idx > 20 && idx < rawTitle.length - 3) {
    return {
      title: rawTitle.slice(0, idx).trim(),
      inferredPublisher: rawTitle.slice(idx + 3).trim(),
    };
  }
  return { title: rawTitle.trim() };
}

/**
 * Parses standard RSS 2.0 or Atom XML feeds cleanly without external XML dependencies.
 */
export function parseRssOrAtomXml(xml: string, fallbackPublisher = "News Feed"): FeedItem[] {
  const items: FeedItem[] = [];
  const itemMatches = xml.match(/<(?:item|entry)\b[^>]*>[\s\S]*?<\/(?:item|entry)>/gi) ?? [];

  for (const block of itemMatches.slice(0, 25)) {
    const rawTitle = extractTag(block, "title");
    const link = extractAtomLink(block);
    if (!rawTitle || !link || !isSafePublicHttpUrl(link)) continue;

    const { title, inferredPublisher } = cleanHeadline(rawTitle);
    if (title.length < 10) continue;

    const publisher =
      extractTag(block, "source") ||
      extractTag(block, "dc:creator") ||
      inferredPublisher ||
      fallbackPublisher;

    const rawDesc =
      extractTag(block, "description") || extractTag(block, "summary") || title;
    const rawDate = extractTag(block, "pubDate") || extractTag(block, "updated") || extractTag(block, "published");
    const parsedDate = rawDate ? new Date(rawDate) : undefined;
    const publishedAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : undefined;
    const media = extractMediaFromRssItemBlock(block, link);

    items.push({
      title,
      link,
      publisher: publisher.slice(0, 100),
      summary: rawDesc.slice(0, 600),
      publishedAt,
      imageUrls: media.imageUrls,
      videoUrls: media.videoUrls,
    });
  }

  return items;
}

const GENERIC_QUERY_WORDS = new Set([
  "news",
  "latest",
  "today",
  "breaking",
  "update",
  "updates",
  "hindi",
  "madhya",
  "pradesh",
  "samachar",
  "headlines",
  "india",
  "state",
  "city",
  "when",
  "taaza",
  "khabar",
  "ताजा",
  "ताज़ा",
  "खबर",
  "समाचार",
  "मध्य",
  "प्रदेश",
]);

function buildCityFilterKeywords(topic: { name: string; query: string }): string[] {
  const tokens = `${topic.name} ${topic.query}`
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !GENERIC_QUERY_WORDS.has(w));
  return Array.from(new Set(tokens));
}

function matchesCityKeywords(item: FeedItem, keywords: string[]): boolean {
  if (keywords.length === 0) return false;
  const haystack = `${item.title} ${item.summary} ${item.link}`.toLowerCase();
  return keywords.some((kw) => haystack.includes(kw));
}

/**
 * Builds curated Hindi + English direct publisher & aggregator RSS URLs for a scope & region/city.
 */
export function buildFeedUrlsForTopic(topic: {
  scope: string;
  name: string;
  query: string;
  rssUrl?: string | null;
}): { primaryUrls: string[]; stateFallbackUrls: string[] } {
  const primaryUrls: string[] = [];
  const stateFallbackUrls: string[] = [];

  if (topic.rssUrl && isSafePublicHttpUrl(topic.rssUrl)) {
    primaryUrls.push(topic.rssUrl.trim());
  }

  const q = topic.query.trim() || topic.name.trim();

  if (topic.scope === "GLOBAL") {
    primaryUrls.push(
      "https://news.google.com/rss/headlines/section/TOPIC/WORLD?hl=hi&gl=IN&ceid=IN:hi",
      "https://news.google.com/rss/headlines/section/TOPIC/WORLD?hl=en-IN&gl=IN&ceid=IN:en",
      "https://feeds.bbci.co.uk/news/world/rss.xml",
      "https://www.abplive.com/news/world/feed",
      "https://www.amarujala.com/rss/world.xml"
    );
  } else if (topic.scope === "NATIONAL") {
    const hint = `${topic.name} ${topic.query}`.toLowerCase();
    if (/sport|cricket|खेल/.test(hint)) {
      primaryUrls.push(
        "https://news.google.com/rss/headlines/section/TOPIC/SPORTS?hl=hi&gl=IN&ceid=IN:hi",
        "https://www.amarujala.com/rss/sports.xml",
        "https://www.abplive.com/sports/feed",
        `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=hi&gl=IN&ceid=IN:hi`
      );
    } else if (/business|economy|market|बिजनेस/.test(hint)) {
      primaryUrls.push(
        "https://news.google.com/rss/headlines/section/TOPIC/BUSINESS?hl=hi&gl=IN&ceid=IN:hi",
        "https://www.amarujala.com/rss/business.xml",
        "https://www.abplive.com/business/feed",
        `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=hi&gl=IN&ceid=IN:hi`
      );
    } else if (/entertainment|bollywood|cinema|मनोरंजन/.test(hint)) {
      primaryUrls.push(
        "https://news.google.com/rss/headlines/section/TOPIC/ENTERTAINMENT?hl=hi&gl=IN&ceid=IN:hi",
        "https://www.amarujala.com/rss/entertainment.xml",
        "https://www.abplive.com/entertainment/feed",
        `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=hi&gl=IN&ceid=IN:hi`
      );
    } else if (/tech|technology|gadget|टेक्नोलॉजी/.test(hint)) {
      primaryUrls.push(
        "https://news.google.com/rss/headlines/section/TOPIC/TECHNOLOGY?hl=hi&gl=IN&ceid=IN:hi",
        "https://www.amarujala.com/rss/technology.xml",
        "https://www.abplive.com/technology/feed",
        `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=hi&gl=IN&ceid=IN:hi`
      );
    } else {
      primaryUrls.push(
        "https://news.google.com/rss/headlines/section/TOPIC/NATION?hl=hi&gl=IN&ceid=IN:hi",
        "https://news.google.com/rss/headlines/section/TOPIC/NATION?hl=en-IN&gl=IN&ceid=IN:en",
        "https://www.abplive.com/news/india/feed",
        "https://www.amarujala.com/rss/india-news.xml",
        "https://feeds.bbci.co.uk/hindi/rss.xml",
        "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3"
      );
      if (q !== "India national government breaking news") {
        primaryUrls.push(
          `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=hi&gl=IN&ceid=IN:hi`
        );
      }
    }
  } else if (topic.scope === "STATE") {
    primaryUrls.push(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:2d`)}&hl=hi&gl=IN&ceid=IN:hi`,
      "https://www.abplive.com/states/madhya-pradesh/feed",
      "https://www.amarujala.com/rss/madhya-pradesh.xml",
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${topic.name} news when:2d`)}&hl=en-IN&gl=IN&ceid=IN:en`
    );
  } else {
    // CITY: combine Google News city queries + city-filtered direct MP publisher RSS feeds (with photos/videos)
    primaryUrls.push(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:3d`)}&hl=hi&gl=IN&ceid=IN:hi`,
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${topic.name} मध्य प्रदेश समाचार when:3d`)}&hl=hi&gl=IN&ceid=IN:hi`,
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${topic.name} Madhya Pradesh news when:4d`)}&hl=en-IN&gl=IN&ceid=IN:en`
    );
    stateFallbackUrls.push(
      "https://www.abplive.com/states/madhya-pradesh/feed",
      "https://www.amarujala.com/rss/madhya-pradesh.xml"
    );
  }

  return {
    primaryUrls: Array.from(new Set(primaryUrls)),
    stateFallbackUrls: Array.from(new Set(stateFallbackUrls)),
  };
}

export function normalizeTextTokens(text: string): Set<string> {
  const stopWords = new Set([
    "news",
    "latest",
    "today",
    "live",
    "updates",
    "hindi",
    "india",
    "madhya",
    "pradesh",
    "की",
    "के",
    "में",
    "है",
    "और",
    "से",
    "को",
    "पर",
    "ने",
    "का",
    "एक",
    "ताजा",
    "खबर",
    "समाचार",
  ]);
  const clean = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));
  return new Set(clean);
}

export function tokenOverlapSimilarity(a: string, b: string): number {
  const ta = normalizeTextTokens(a);
  const tb = normalizeTextTokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const w of ta) {
    if (tb.has(w)) shared += 1;
  }
  const denom = Math.min(ta.size, tb.size);
  return denom > 0 ? shared / denom : 0;
}

/**
 * Strict clustering check so only reports covering the exact same event cluster together.
 */
function areSameStoryHeadlines(a: string, b: string): boolean {
  const ta = normalizeTextTokens(a);
  const tb = normalizeTextTokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let shared = 0;
  for (const w of ta) {
    if (tb.has(w)) shared += 1;
  }
  if (shared < 3) return false;
  const unionSize = ta.size + tb.size - shared;
  const jaccard = unionSize > 0 ? shared / unionSize : 0;
  const minOverlap = shared / Math.min(ta.size, tb.size);
  return jaccard >= 0.28 || minOverlap >= 0.5;
}

async function fetchSingleFeed(url: string): Promise<FeedItem[]> {
  if (!isSafePublicHttpUrl(url)) return [];
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; Dhamaka24x7Bot/1.0)",
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const host = new URL(url).hostname;
    return parseRssOrAtomXml(xml, host);
  } catch {
    return [];
  }
}

/**
 * Fetches live feeds for a topic and clusters multi-publisher reports on the same story.
 */
export async function fetchClusteredNewsForTopic(topic: {
  scope: string;
  name: string;
  query: string;
  rssUrl?: string | null;
}): Promise<FeedCluster[]> {
  const { primaryUrls, stateFallbackUrls } = buildFeedUrlsForTopic(topic);
  const cityKeywords = topic.scope === "CITY" ? buildCityFilterKeywords(topic) : [];

  const [primaryResults, stateResults] = await Promise.all([
    Promise.all(primaryUrls.map((u) => fetchSingleFeed(u))),
    Promise.all(stateFallbackUrls.map((u) => fetchSingleFeed(u))),
  ]);

  const filteredStateResults = stateResults.map((list) =>
    list.filter((item) => matchesCityKeywords(item, cityKeywords))
  );
  const results = [...primaryResults, ...filteredStateResults];

  const cutoffMs = Date.now() - 96 * 60 * 60 * 1000; // last 4 days max
  const flat: FeedItem[] = [];
  const seenUrls = new Set<string>();

  for (const list of results) {
    for (const item of list) {
      if (item.publishedAt && item.publishedAt.getTime() < cutoffMs) continue;
      const key = item.link.split("?")[0];
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      flat.push(item);
    }
  }

  flat.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));

  const clusters: FeedCluster[] = [];
  for (const item of flat) {
    const existing = clusters.find((c) => areSameStoryHeadlines(c.primary.title, item.title));
    if (existing) {
      const primaryIsWrapper = existing.primary.link.includes("news.google.com");
      const itemIsDirect = !item.link.includes("news.google.com");
      if (primaryIsWrapper && itemIsDirect) {
        const previousPrimary = existing.primary;
        existing.primary = item;
        if (
          existing.supporting.length < 4 &&
          item.publisher.toLowerCase() !== previousPrimary.publisher.toLowerCase()
        ) {
          existing.supporting.push(previousPrimary);
        }
      } else if (
        existing.supporting.length < 4 &&
        existing.primary.publisher.toLowerCase() !== item.publisher.toLowerCase()
      ) {
        existing.supporting.push(item);
      }
    } else {
      clusters.push({ primary: item, supporting: [] });
    }
  }

  // Prioritize today's current breaking news first, then multi-source corroboration, then direct publisher media
  const nowMs = Date.now();
  const freshnessTier = (d?: Date | null): number => {
    if (!d) return 1;
    const ageHours = (nowMs - d.getTime()) / 3_600_000;
    if (ageHours <= 12) return 3;
    if (ageHours <= 24) return 2;
    if (ageHours <= 48) return 1;
    return 0;
  };

  clusters.sort((a, b) => {
    const aTier = freshnessTier(a.primary.publishedAt);
    const bTier = freshnessTier(b.primary.publishedAt);
    if (bTier !== aTier) {
      return bTier - aTier;
    }
    if (b.supporting.length !== a.supporting.length) {
      return b.supporting.length - a.supporting.length;
    }
    const aDirect = a.primary.link.includes("news.google.com") ? 0 : 1;
    const bDirect = b.primary.link.includes("news.google.com") ? 0 : 1;
    if (bDirect !== aDirect) {
      return bDirect - aDirect;
    }
    const aMedia = a.primary.imageUrls.length > 0 ? 1 : 0;
    const bMedia = b.primary.imageUrls.length > 0 ? 1 : 0;
    if (bMedia !== aMedia) {
      return bMedia - aMedia;
    }
    return (b.primary.publishedAt?.getTime() ?? 0) - (a.primary.publishedAt?.getTime() ?? 0);
  });

  return clusters;
}
