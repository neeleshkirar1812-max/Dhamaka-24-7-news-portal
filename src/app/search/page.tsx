import type { Metadata } from "next";
import { Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { LATEST_ORDER, PUBLIC_ARTICLE_WHERE } from "@/lib/news-queries";
import { expandSearchTokenGroups } from "@/lib/seo";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { ArticleCard } from "@/components/public/ArticleCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "खबरें खोजें",
  robots: { index: false, follow: true },
};

function buildTermOrFilters(variants: string[]) {
  return variants.flatMap((term) => [
    { title: { contains: term } },
    { subtitle: { contains: term } },
    { excerpt: { contains: term } },
    { content: { contains: term } },
    { slug: { contains: term.toLowerCase().replace(/\s+/g, "-") } },
    { category: { name: { contains: term } } },
    { category: { slug: { contains: term.toLowerCase().replace(/\s+/g, "-") } } },
    { tags: { some: { tag: { name: { contains: term } } } } },
  ]);
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() || "";
  const tokenGroups = expandSearchTokenGroups(query);

  const articles = await (async () => {
    if (!query || tokenGroups.length === 0) {
      return prisma.article.findMany({
        where: PUBLIC_ARTICLE_WHERE,
        orderBy: LATEST_ORDER,
        take: 20,
        include: { category: { select: { name: true, slug: true } } },
      });
    }

    const andConditions = tokenGroups.map((variants) => ({
      OR: buildTermOrFilters(variants),
    }));

    const strictMatches = await prisma.article.findMany({
      where: {
        ...PUBLIC_ARTICLE_WHERE,
        AND: andConditions,
      },
      orderBy: LATEST_ORDER,
      take: 50,
      include: { category: { select: { name: true, slug: true } } },
    });

    if (strictMatches.length > 0 || tokenGroups.length === 1) {
      return strictMatches;
    }

    return prisma.article.findMany({
      where: {
        ...PUBLIC_ARTICLE_WHERE,
        OR: tokenGroups.flatMap((variants) => buildTermOrFilters(variants)),
      },
      orderBy: LATEST_ORDER,
      take: 50,
      include: { category: { select: { name: true, slug: true } } },
    });
  })();

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {query
              ? `"${query}" के लिए खोज परिणाम (${articles.length})`
              : "खबरें और आर्काइव खोजें (Search News Archive)"}
          </h1>
          <form action="/search" method="GET" className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="कोई भी पुरानी या नई खबर, शहर (राहतगांव, भोपाल, इंदौर) या विषय खोजें..."
                className="w-full pl-3.5 pr-9 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer"
            >
              खोजें
            </button>
          </form>
        </div>

        {!query && articles.length > 0 && (
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            हाल ही में प्रकाशित समाचार (Recent &amp; Archive)
          </div>
        )}

        {articles.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            {query
              ? "कोई समाचार नहीं मिला। कृपया दूसरे शब्दों से खोजें।"
              : "ऊपर सर्च बॉक्स में कोई विषय लिखें।"}
          </div>
        ) : (
          <div className="space-y-3">
            {articles.map((art) => (
              <ArticleCard key={art.id} article={art} variant="horizontal" />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
