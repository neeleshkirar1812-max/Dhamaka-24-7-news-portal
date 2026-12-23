import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { PUBLIC_ARTICLE_WHERE } from "@/lib/news-queries";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const base = env.siteUrl.replace(/\/$/, "");
  const [categories, articles, categoryMax] = await Promise.all([
    prisma.category.findMany({ select: { id: true, slug: true } }),
    prisma.article.findMany({
      where: PUBLIC_ARTICLE_WHERE,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 25000,
      select: { slug: true, title: true, featuredImage: true, updatedAt: true, publishedAt: true },
    }),
    prisma.article.groupBy({
      by: ["categoryId"],
      where: PUBLIC_ARTICLE_WHERE,
      _max: { updatedAt: true, publishedAt: true },
    }),
  ]);

  const latestArticleTime =
    articles[0]?.updatedAt ?? articles[0]?.publishedAt ?? new Date();
  const homeLastMod = latestArticleTime.toISOString();
  const catLastModMap = new Map(
    categoryMax.map((c) => [
      c.categoryId,
      (c._max.updatedAt ?? c._max.publishedAt ?? latestArticleTime).toISOString(),
    ])
  );

  const staticPages = ["about", "contact", "privacy-policy", "terms", "disclaimer"];
  const urls = [
    `<url><loc>${base}/</loc><lastmod>${homeLastMod}</lastmod><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${base}/archive</loc><lastmod>${homeLastMod}</lastmod><changefreq>hourly</changefreq><priority>0.8</priority></url>`,
    ...staticPages.map(
      (p) => `<url><loc>${base}/${p}</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>`
    ),
    ...categories.map(
      (c) =>
        `<url><loc>${base}/category/${c.slug}</loc><lastmod>${catLastModMap.get(c.id) ?? homeLastMod}</lastmod><changefreq>hourly</changefreq><priority>0.8</priority></url>`
    ),
    ...articles.map((a) => {
      const img =
        a.featuredImage && /^https?:\/\//i.test(a.featuredImage)
          ? `<image:image><image:loc>${escapeXml(a.featuredImage)}</image:loc><image:title>${escapeXml(a.title)}</image:title></image:image>`
          : "";
      return `<url><loc>${base}/news/${a.slug}</loc><lastmod>${a.updatedAt.toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.9</priority>${img}</url>`;
    }),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join("\n")}
</urlset>`;

  return new NextResponse(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
