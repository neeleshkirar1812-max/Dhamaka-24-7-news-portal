import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrendingUp } from "lucide-react";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { getCategorySeoProfile } from "@/lib/seo";
import {
  LATEST_ORDER,
  PUBLIC_ARTICLE_WHERE,
  getTrendingArticles,
} from "@/lib/news-queries";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { ArticleCard } from "@/components/public/ArticleCard";
import { LoadMoreFeed } from "@/components/public/LoadMoreFeed";
import { AdSlot } from "@/components/public/AdSlot";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await prisma.category.findUnique({ where: { slug } });
  if (!cat) return {};
  const seo = getCategorySeoProfile(cat);
  const url = `${env.siteUrl}/category/${cat.slug}`;
  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "hi_IN",
      url,
      siteName: "धमाका 24*7 (Dhamaka News)",
      title: seo.title,
      description: seo.description,
      images: [
        {
          url: `${env.siteUrl}/og-default.png`,
          width: 1200,
          height: 630,
          alt: seo.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [`${env.siteUrl}/og-default.png`],
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const category = await prisma.category.findUnique({
    where: { slug },
    include: { children: { orderBy: { order: "asc" } } },
  });

  if (!category) {
    notFound();
  }

  const categoryIds = [category.id, ...category.children.map((c) => c.id)];

  const [articles, totalCount, trending] = await Promise.all([
    prisma.article.findMany({
      where: { ...PUBLIC_ARTICLE_WHERE, categoryId: { in: categoryIds } },
      orderBy: LATEST_ORDER,
      take: 10,
      include: { category: { select: { name: true, slug: true } } },
    }),
    prisma.article.count({
      where: { ...PUBLIC_ARTICLE_WHERE, categoryId: { in: categoryIds } },
    }),
    getTrendingArticles(6),
  ]);

  const catSeo = getCategorySeoProfile(category);
  const catUrl = `${env.siteUrl}/category/${category.slug}`;
  const catJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": catUrl,
        url: catUrl,
        name: catSeo.title,
        description: catSeo.description,
        inLanguage: "hi",
        isPartOf: { "@id": `${env.siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "होम", item: env.siteUrl },
          { "@type": "ListItem", position: 2, name: `${category.name} (${catSeo.enName})`, item: catUrl },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(catJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <SiteHeader activeSlug={slug} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-6 space-y-6">
        <div className="border-b-2 border-red-700 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 mb-1">
              <Link href="/" className="hover:text-red-700">होम</Link> / {category.name}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {category.name} न्यूज़ ({catSeo.enName})
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {catSeo.subtitle}
            </p>
          </div>

          {category.slug !== "madhya-pradesh" && category.children.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {category.children.map((child) => (
                <Link
                  key={child.id}
                  href={`/category/${child.slug}`}
                  className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium hover:border-red-500 hover:text-red-700"
                >
                  {child.name}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            {articles.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
                इस श्रेणी में अभी कोई समाचार प्रकाशित नहीं है।
              </div>
            ) : (
              <LoadMoreFeed
                initialArticles={articles}
                totalCount={totalCount}
                categorySlug={slug}
                betweenAdNode={<AdSlot placement="list-between" />}
              />
            )}
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-2.5 overflow-hidden has-[[data-ad-collapsed=true]]:hidden">
              <AdSlot placement="sidebar-top" />
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-base font-extrabold text-slate-900 border-b-2 border-red-700 pb-2 mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-red-700" />
                सबसे ज्यादा पढ़ी गईं
              </h3>
              {trending.map((art) => (
                <ArticleCard key={art.id} article={art} variant="compact" />
              ))}
            </div>
            <div className="sticky top-36 z-10 overflow-hidden bg-white rounded-xl border border-slate-200 p-2.5 has-[[data-ad-collapsed=true]]:hidden">
              <AdSlot placement="sidebar-sticky" />
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
