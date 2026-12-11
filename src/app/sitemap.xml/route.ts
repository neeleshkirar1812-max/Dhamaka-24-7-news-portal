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
  const nowIso = new Date().toISOString();
  const [categories, articles] = await Promise.all([
    prisma.category.findMany({ select: { slug: true } }),
    prisma.article.findMany({
      where: PUBLIC_ARTICLE_WHERE,
      orderBy: { publishedAt: "desc" },
      take: 1000,
      select: { slug: true, title: true, featuredImage: true, updatedAt: true },
    }),
  ]);

  const staticPages = ["about", "contact", "privacy-policy", "terms", "disclaimer"];
  const urls = [
    `<url><loc>${base}/</loc><lastmod>${nowIso}</lastmod><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
    ...staticPages.map(
      (p) => `<url><loc>${base}/${p}</loc><lastmod>${nowIso}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>`
    ),
    ...categories.map(
      (c) => `<url><loc>${base}/category/${c.slug}</loc><lastmod>${nowIso}</lastmod><changefreq>hourly</changefreq><priority>0.8</priority></url>`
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
