import { z } from "zod";

export const AiRewriteActionSchema = z.enum([
  "rewrite",
  "shorten",
  "expand",
  "fix_grammar",
  "tone_formal",
  "tone_neutral",
  "tone_simple",
]);

export const AiRewriteInputSchema = z.object({
  text: z.string().min(1).max(8000),
  action: AiRewriteActionSchema,
  language: z.enum(["auto", "hi", "en"]).optional().default("auto"),
});

export const AiRewriteOutputSchema = z.object({
  rewrittenText: z.string().min(1),
});

export const AiSeoPackInputSchema = z.object({
  title: z.string().min(1).max(300),
  content: z.string().min(1).max(20000),
  language: z.enum(["auto", "hi", "en"]).optional().default("auto"),
});

export const AiSeoPackOutputSchema = z.object({
  excerpt: z.string().min(1).max(400),
  metaTitle: z.string().min(1).max(70),
  metaDescription: z.string().min(1).max(170),
  tags: z.array(z.string().min(1).max(40)).min(3).max(8),
  slug: z.string().min(3).max(100),
});

export const AiHeadlinesInputSchema = z.object({
  title: z.string().max(300).optional().default(""),
  content: z.string().min(1).max(15000),
  language: z.enum(["auto", "hi", "en"]).optional().default("auto"),
});

export const AiHeadlinesOutputSchema = z.object({
  headlines: z.array(z.string().min(5).max(180)).min(3).max(5),
});

export const AiCategoryInputSchema = z.object({
  title: z.string().min(1).max(300),
  content: z.string().min(1).max(12000),
});

export const AiCategoryOutputSchema = z.object({
  categoryId: z.string().min(1),
  subCategoryId: z.string().nullable().optional(),
  reason: z.string().max(300).optional(),
});

export const AiTranslateInputSchema = z.object({
  articleId: z.string().min(1),
  targetLanguage: z.enum(["hi", "en"]),
});

export const AiTranslateOutputSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  excerpt: z.string().min(1),
  content: z.string().min(1),
  metaTitle: z.string().max(70).optional(),
  metaDescription: z.string().max(170).optional(),
});

export const AiDraftFromNotesInputSchema = z.object({
  notes: z.string().min(10).max(12000),
  language: z.enum(["hi", "en"]).default("hi"),
  categoryId: z.string().min(1),
});

export const AiDraftFromNotesOutputSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  excerpt: z.string().min(1),
  content: z.string().min(1),
  tags: z.array(z.string()).max(8).optional().default([]),
});

export const AiImageAltInputSchema = z.object({
  imageUrl: z.string().min(1).max(1000),
  contextTitle: z.string().max(300).optional().default(""),
  language: z.enum(["hi", "en"]).optional().default("hi"),
});

export const AiImageAltOutputSchema = z.object({
  altText: z.string().min(1).max(160),
  caption: z.string().min(1).max(240),
});

export const AiTickerInputSchema = z.object({
  title: z.string().min(1).max(300),
  content: z.string().max(6000).optional().default(""),
  language: z.enum(["auto", "hi", "en"]).optional().default("auto"),
});

export const AiTickerOutputSchema = z.object({
  tickerText: z.string().min(5).max(90),
});

export const AiSummaryInputSchema = z.object({
  title: z.string().min(1).max(300),
  content: z.string().min(1).max(20000),
  language: z.enum(["auto", "hi", "en"]).optional().default("auto"),
});

export const AiSummaryOutputSchema = z.object({
  bullets: z.array(z.string().min(5).max(220)).min(3).max(4),
});

export const AiRevenueInsightsOutputSchema = z.object({
  summary: z.string().min(1),
  highlights: z.array(z.string()).min(1).max(5),
  recommendations: z.array(z.string()).min(1).max(5),
});

export const AutoNewsSourceCitationSchema = z.object({
  publisher: z.string().nullish().transform((v) => v?.trim() || "News Source"),
  title: z.string().nullish().transform((v) => v?.trim() || ""),
  url: z.string().max(700).nullish().transform((v) => v?.trim() || ""),
});

function normalizeAutoNewsPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const obj = { ...(raw as Record<string, unknown>) };

  // Support minor key variations from grounded/non-JSON Gemini modes
  if (typeof obj.title !== "string" || !obj.title.trim()) {
    if (typeof obj.headline === "string" && obj.headline.trim()) {
      obj.title = obj.headline;
    }
  }
  if (typeof obj.title === "string") {
    obj.title = obj.title.trim().slice(0, 380);
  }

  if (typeof obj.contentHtml !== "string" || !obj.contentHtml.trim()) {
    if (Array.isArray(obj.contentHtml)) {
      obj.contentHtml = obj.contentHtml
        .map((p) => String(p ?? "").trim())
        .filter(Boolean)
        .map((p) => (/<p\b/i.test(p) ? p : `<p>${p}</p>`))
        .join("\n");
    } else if (typeof obj.content === "string" && obj.content.trim()) {
      obj.contentHtml = obj.content;
    } else if (typeof obj.articleHtml === "string" && obj.articleHtml.trim()) {
      obj.contentHtml = obj.articleHtml;
    } else if (typeof obj.excerpt === "string" && obj.excerpt.trim().length >= 20) {
      obj.contentHtml = `<p>${obj.excerpt.trim()}</p>`;
    }
  }

  const verRaw = String(obj.verification ?? "").trim().toUpperCase();
  const numMatch =
    typeof obj.confidence === "number"
      ? obj.confidence
      : typeof obj.confidence === "string"
        ? Number.parseFloat(obj.confidence.match(/\d+(?:\.\d+)?/)?.[0] ?? "")
        : Number.NaN;
  const fallbackConf = verRaw === "VERIFIED" ? 84 : verRaw === "DISPUTED" ? 25 : 65;
  const numericConf = Number.isFinite(numMatch) ? numMatch : fallbackConf;
  obj.confidence = Math.max(0, Math.min(100, numericConf));

  if (typeof obj.aiSummaryBullets === "string") {
    obj.aiSummaryBullets = obj.aiSummaryBullets
      .split(/\r?\n/)
      .map((s) => s.replace(/^[•\-*]\s*/, "").trim())
      .filter((s) => s.length >= 2);
  } else if (Array.isArray(obj.aiSummaryBullets)) {
    obj.aiSummaryBullets = obj.aiSummaryBullets
      .map((s) => String(s ?? "").replace(/^[•\-*]\s*/, "").trim())
      .filter((s) => s.length >= 2);
  }

  if (typeof obj.tags === "string") {
    obj.tags = obj.tags
      .split(/[,|#]/)
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (Array.isArray(obj.tags)) {
    obj.tags = obj.tags.map((s) => String(s ?? "").trim()).filter(Boolean);
  }

  if (Array.isArray(obj.verifiedSources)) {
    obj.verifiedSources = obj.verifiedSources
      .map((item) => {
        if (typeof item === "string") {
          return { publisher: "News Source", title: "", url: item.trim() };
        }
        return item;
      })
      .filter((item) => item && typeof item === "object");
  }

  return obj;
}

export const AutoNewsFactCheckOutputSchema = z.preprocess(
  normalizeAutoNewsPayload,
  z.object({
    verification: z
      .string()
      .nullish()
      .transform((v) => {
        const upper = (v ?? "").trim().toUpperCase();
        if (upper === "VERIFIED" || upper === "DISPUTED" || upper === "NEEDS_REVIEW") return upper;
        return "NEEDS_REVIEW";
      }),
    confidence: z.number().min(0).max(100),
    factCheckNotes: z.string().nullish().transform((v) => v?.trim() || "Verified across source feeds."),
    verifiedSources: z.array(AutoNewsSourceCitationSchema).nullish().transform((v) => (Array.isArray(v) ? v : [])),
    title: z.string().trim().min(3).max(400),
    subtitle: z.string().nullish().transform((v) => v?.trim() || null),
    excerpt: z.string().nullish().transform((v) => v?.trim() || ""),
    contentHtml: z.string().trim().min(20),
    aiSummaryBullets: z
      .array(z.string().trim().min(2))
      .nullish()
      .transform((v) => (Array.isArray(v) ? v : [])),
    tags: z
      .array(z.string().trim().min(1))
      .nullish()
      .transform((v) => (Array.isArray(v) ? v : [])),
    metaTitle: z.string().nullish().transform((v) => v?.trim() || ""),
    metaDescription: z.string().nullish().transform((v) => v?.trim() || ""),
    slug: z.string().nullish().transform((v) => v?.trim() || ""),
    isBreaking: z
      .union([z.boolean(), z.string()])
      .nullish()
      .transform((v) => v === true || String(v).toLowerCase() === "true"),
    imagePrompt: z.string().nullish().transform((v) => v?.trim() || ""),
  })
);
