import type { Metadata } from "next";
import Link from "next/link";
import { Flame, TrendingUp, MapPin, Search } from "lucide-react";
import { env } from "@/lib/env";
import { publishScheduledArticles } from "@/lib/scheduler";
import {
  formatTimeAgo,
  getHomepageFeedData,
  getTrendingArticles,
} from "@/lib/news-queries";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { ArticleCard } from "@/components/public/ArticleCard";
import { LoadMoreFeed } from "@/components/public/LoadMoreFeed";
import { AdSlot } from "@/components/public/AdSlot";
import { ArticlePhotoSlider } from "@/components/public/ArticlePhotoSlider";
import { buildArticlePhotoSlides } from "@/lib/article-gallery";

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: {
    canonical: env.siteUrl,
  },
  openGraph: {
    type: "website",
    locale: "hi_IN",
    url: env.siteUrl,
    siteName: "धमाका 24*7 (Dhamaka News)",
    title: "धमाका 24*7 न्यूज़ (Dhamaka News) | मध्य प्रदेश, देश और दुनिया की ताजा खबरें",
    description:
      "Dhamaka News (धमाका 24*7) — मध्य प्रदेश के सभी शहरों (भोपाल, इंदौर, ग्वालियर, जबलपुर, उज्जैन) और देश-दुनिया की ताजा खबरें, विश्लेषण और ब्रेकिंग न्यूज़।",
  },
  twitter: {
    card: "summary_large_image",
    title: "धमाका 24*7 न्यूज़ (Dhamaka News) | मध्य प्रदेश, देश और दुनिया की ताजा खबरें",
    description:
      "Dhamaka News — मध्य प्रदेश, देश और दुनिया की ताजा और सत्यापित खबरें।",
  },
};

export default async function HomePage() {
  await publishScheduledArticles().catch(() => {});

  const [
    { heroPool, sideStories, heroIds, initialFeed, feedTotalCount, hasOlderHidden, cityCategories },
    trendingArticles,
  ] = await Promise.all([getHomepageFeedData(), getTrendingArticles(6)]);

  const heroStories = heroPool.map((story) => {
    const firstSlide = buildArticlePhotoSlides(story)[0];
    return {
      id: story.id,
      href: `/news/${story.slug}`,
      title: story.title,
      excerpt: story.excerpt,
      categoryName: story.category.name,
      timeText: formatTimeAgo(story.publishedAt ?? story.createdAt),
      imageUrl: firstSlide?.url ?? null,
      imageAlt: firstSlide?.alt ?? story.title,
    };
  });

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: heroStories.slice(0, 10).map((s, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      url: `${env.siteUrl}${s.href}`,
      name: s.title,
    })),
  };

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <SiteHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-6 space-y-8">
        {/* Hero Section: Multi-News Auto-Scroller (Left) + Side Stories (Right) */}
        {heroStories.length > 0 && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <ArticlePhotoSlider variant="hero" stories={heroStories} />

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {sideStories.map((story) => (
                <Link
                  key={story.id}
                  href={`/news/${story.slug}`}
                  className="group bg-white rounded-lg border border-slate-200 p-3 flex gap-3 hover:shadow-md transition"
                >
                  {story.featuredImage && (
                    <img
                      src={story.featuredImage}
                      alt={story.imageAlt || story.title}
                      className="w-24 h-20 object-cover rounded flex-shrink-0 bg-slate-100"
                    />
                  )}
                  <div className="min-w-0 flex flex-col justify-between">
                    <span className="text-[11px] font-bold text-red-700">
                      {story.category.name}
                    </span>
                    <h2 className="text-sm font-bold text-slate-900 group-hover:text-red-700 line-clamp-2 leading-snug">
                      {story.title}
                    </h2>
                    <span suppressHydrationWarning className="text-[11px] text-slate-500">
                      {formatTimeAgo(story.publishedAt ?? story.createdAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Main Content + Sidebar */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Latest News Feed */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-red-700 pb-2">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Flame className="w-5 h-5 text-red-700" />
                ताजा खबरें (Latest News)
              </h2>
              <div className="flex items-center gap-3">
                <Link
                  href="/archive"
                  className="text-xs font-semibold text-slate-600 hover:text-red-700 hover:underline"
                >
                  आर्काइव (Archive)
                </Link>
                <Link
                  href="/search"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                >
                  <Search className="w-3.5 h-3.5" />
                  पुरानी खबरें खोजें
                </Link>
              </div>
            </div>

            <LoadMoreFeed
              initialArticles={initialFeed}
              totalCount={feedTotalCount}
              excludeIds={heroIds}
              loadMoreLabel={
                hasOlderHidden
                  ? "पुरानी व अन्य खबरें देखें (Archive / Load More)"
                  : "और खबरें देखें (Load More)"
              }
              betweenAdNode={<AdSlot placement="list-between" />}
            />
          </div>

          {/* Trending & Ads Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-2.5 overflow-hidden has-[[data-ad-collapsed=true]]:hidden">
              <AdSlot placement="sidebar-top" />
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <h3 className="text-base font-extrabold text-slate-900 border-b-2 border-red-700 pb-2 mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-red-700" />
                सबसे ज्यादा पढ़ी गईं (Most Read)
              </h3>
              <div>
                {trendingArticles.map((art) => (
                  <ArticleCard key={art.id} article={art} variant="compact" />
                ))}
              </div>
            </div>

            <div className="sticky top-36 z-10 overflow-hidden bg-white rounded-xl border border-slate-200 p-2.5 has-[[data-ad-collapsed=true]]:hidden">
              <AdSlot placement="sidebar-sticky" />
            </div>
          </aside>
        </section>

        {/* City-wise MP Blocks */}
        <section className="space-y-6">
          <div className="border-b-2 border-red-700 pb-2 flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-red-700" />
              मध्य प्रदेश शहर विशेष (MP City News — Indore, Bhopal, Gwalior, Ujjain)
            </h2>
            <Link href="/category/madhya-pradesh" className="text-xs font-bold text-red-700 hover:underline">
              सभी शहर देखें →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {cityCategories
              .filter((c) => c.articles.length > 0)
              .map((city) => (
                <div
                  key={city.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="font-extrabold text-base text-red-700">{city.name}</h3>
                    <Link
                      href={`/category/${city.slug}`}
                      className="text-xs text-slate-500 hover:text-red-700 font-medium"
                    >
                      और देखें →
                    </Link>
                  </div>
                  <div>
                    {city.articles.map((art) => (
                      <ArticleCard key={art.id} article={art} variant="compact" hideCategory />
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
