import { z } from "zod";

export interface GallerySlide {
  url: string;
  caption?: string | null;
  alt?: string | null;
}

export const GallerySlideInputSchema = z.union([
  z.string().min(1).max(1000),
  z.object({
    url: z.string().min(1).max(1000),
    caption: z.string().max(400).optional().nullable(),
  }),
]);

export const GalleryImagesArraySchema = z
  .array(GallerySlideInputSchema)
  .max(12)
  .optional()
  .nullable();

const MAX_GALLERY_SLIDES = 12;

/**
 * Validates that a URL strictly uses http: or https: (blocks javascript:/data:/file: XSS).
 */
export function isSafeHttpUrl(raw: string | null | undefined): raw is string {
  if (!raw || typeof raw !== "string") return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates that a navigation link is "#", a safe relative path, or http(s).
 */
export function isSafeNavUrl(raw: string | null | undefined): raw is string {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (trimmed === "#") return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return true;
  }
  return isSafeHttpUrl(trimmed);
}

/**
 * Validates that an image URL uses http(s) or a safe app-relative path (not protocol-relative //).
 */
export function isSafeImageUrl(raw: string | null | undefined): raw is string {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return true;
  }
  return isSafeHttpUrl(trimmed);
}

/**
 * Parses serialized article gallery JSON (supports string[] or { url, caption }[]).
 */
export function parseGalleryImages(raw: string | null | undefined): GallerySlide[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: GallerySlide[] = [];

    for (const item of parsed) {
      const urlRaw = typeof item === "string" ? item : (item as { url?: unknown })?.url;
      if (typeof urlRaw !== "string") continue;
      const url = urlRaw.trim();
      if (!isSafeImageUrl(url) || seen.has(url)) continue;
      seen.add(url);

      const captionRaw =
        typeof item === "object" && item !== null
          ? (item as { caption?: unknown }).caption
          : undefined;
      const caption =
        typeof captionRaw === "string" && captionRaw.trim() ? captionRaw.trim() : null;

      out.push({ url, caption });
      if (out.length >= MAX_GALLERY_SLIDES) break;
    }

    return out;
  } catch {
    return [];
  }
}

/**
 * Normalizes and serializes gallery items for database storage; returns null when empty.
 */
export function serializeGalleryImages(
  items:
    | Array<string | { url: string; caption?: string | null }>
    | null
    | undefined
): string | null {
  if (!items || items.length === 0) return null;
  const seen = new Set<string>();
  const cleaned: Array<{ url: string; caption?: string }> = [];

  for (const item of items) {
    const rawUrl = typeof item === "string" ? item : item?.url;
    if (!isSafeImageUrl(rawUrl)) continue;
    const url = rawUrl.trim();
    if (seen.has(url)) continue;
    seen.add(url);

    const rawCaption = typeof item === "object" && item !== null ? item.caption : undefined;
    const caption = typeof rawCaption === "string" ? rawCaption.trim() : "";
    cleaned.push(caption ? { url, caption } : { url });
    if (cleaned.length >= MAX_GALLERY_SLIDES) break;
  }

  return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
}

/**
 * Combines primary featuredImage and galleryImages into ordered unique slides for public rendering.
 */
export function buildArticlePhotoSlides(input: {
  title: string;
  featuredImage?: string | null;
  galleryImages?: string | null;
  imageCaption?: string | null;
  imageAlt?: string | null;
}): GallerySlide[] {
  const slides: GallerySlide[] = [];
  const seen = new Set<string>();

  if (isSafeImageUrl(input.featuredImage)) {
    const coverUrl = input.featuredImage.trim();
    seen.add(coverUrl);
    slides.push({
      url: coverUrl,
      caption: input.imageCaption?.trim() || null,
      alt: input.imageAlt?.trim() || input.title,
    });
  }

  for (const extra of parseGalleryImages(input.galleryImages)) {
    if (seen.has(extra.url)) continue;
    seen.add(extra.url);
    slides.push({
      url: extra.url,
      caption: extra.caption ?? (input.imageCaption?.trim() || null),
      alt: extra.caption || input.imageAlt?.trim() || input.title,
    });
  }

  return slides;
}

export interface ParsedVideoEmbed {
  url: string;
  kind: "iframe" | "video";
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;
const VIMEO_ID_RE = /^\d{5,15}$/;

/**
 * Normalizes YouTube, Vimeo, or direct MP4/WebM video URLs cleanly for safe playback.
 * Rejects javascript:, data:, or unsupported untrusted iframe URLs.
 */
export function parseRenderableVideo(
  raw: string | null | undefined
): ParsedVideoEmbed | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith("/api/uploads/") &&
    /\.(mp4|webm)(?:\?.*)?$/i.test(trimmed)
  ) {
    return { url: trimmed, kind: "video" };
  }

  if (!isSafeHttpUrl(trimmed)) return null;

  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();

    if (host === "youtu.be") {
      const id = u.pathname.split("/").filter(Boolean)[0] ?? "";
      if (YOUTUBE_ID_RE.test(id)) {
        return { url: `https://www.youtube-nocookie.com/embed/${id}`, kind: "iframe" };
      }
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      let id = "";
      if (u.pathname === "/watch") {
        id = u.searchParams.get("v") ?? "";
      } else {
        const parts = u.pathname.split("/").filter(Boolean);
        if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") {
          id = parts[1] ?? "";
        }
      }
      if (YOUTUBE_ID_RE.test(id)) {
        return { url: `https://www.youtube-nocookie.com/embed/${id}`, kind: "iframe" };
      }
      return null;
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const parts = u.pathname.split("/").filter(Boolean);
      const id = parts[parts[0] === "video" ? 1 : 0] ?? "";
      if (VIMEO_ID_RE.test(id)) {
        return { url: `https://player.vimeo.com/video/${id}`, kind: "iframe" };
      }
      return null;
    }

    // Direct HTML5 playable video URL (Cloudinary video/upload or .mp4/.webm)
    if (
      /\.(mp4|webm|m4v)(?:\?.*)?$/i.test(u.pathname) ||
      (host === "res.cloudinary.com" && u.pathname.includes("/video/upload/"))
    ) {
      return { url: u.toString(), kind: "video" };
    }

    return null;
  } catch {
    return null;
  }
}

export function isSafeVideoUrl(raw: string | null | undefined): boolean {
  return parseRenderableVideo(raw) !== null;
}

