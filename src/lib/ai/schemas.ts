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

export const AutoNewsFactCheckOutputSchema = z.object({
  verification: z
    .string()
    .transform((v) => {
      const upper = v.trim().toUpperCase();
      if (upper === "VERIFIED" || upper === "DISPUTED" || upper === "NEEDS_REVIEW") return upper;
      return "NEEDS_REVIEW";
    }),
  confidence: z.preprocess(
    (v) => (typeof v === "string" ? Number.parseFloat(v.replace(/%/g, "").trim()) : v),
    z.number().min(0).max(100)
  ),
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
});
