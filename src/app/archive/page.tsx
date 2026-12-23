import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ChevronLeft, ChevronRight } from "lucide-react";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { LATEST_ORDER, PUBLIC_ARTICLE_WHERE } from "@/lib/news-queries";
import { getCategorySeoProfile } from "@/lib/seo";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";
import { ArticleCard } from "@/components/public/ArticleCard";

export const revalidate = 120;

const PAGE_SIZE = 30;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; cat?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const pageNum = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const catSlug = sp.cat?.trim() || "";
  const cat = catSlug
    ? await prisma.category.findUnique({ where: { slug: catSlug } })
    : null;
  const catSeo = cat ? getCategorySeoProfile(cat) : null;

  const baseTitle = catSeo
    ? `${cat!.name} समाचार आर्काइव (${catSeo.enName} Archive)`
    : "समाचार आर्काइव (News Archive — Indore, Bhopal, MP News)";
  const title = pageNum > 1 ? `${baseTitle} — पेज ${pageNum}` : baseTitle;
  const description =
    "धमाका 24*7 (Dhamaka News) का पूरा समाचार आर्काइव — भोपाल, इंदौर, ग्वालियर, जबलपुर, उज्जैन व देश-दुनिया की सभी पुरानी और ताजा खबरें पढ़ें।";
  const canonical =
    pageNum === 1 && !cat
      ? `${env.siteUrl}/archive`
      : `${env.siteUrl}/archive?${new URLSearchParams({
          ...(cat ? { cat: cat.slug } : {}),
          ...(pageNum > 1 ? { page: String(pageNum) } : {}),
        }).toString()}`;

  return {
    title,
    description,
    keywords: [
      "Dhamaka News Archive",
      "Indore News Archive",
      "Bhopal News Archive",
      "MP News Archive",
      "धमाका 24*7 आर्काइव",
    ],
    alternates: { canonical },
  };
}

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; cat?: string }>;
}) {
  const sp = await searchParams;
  const pageNum = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const catSlug = sp.cat?.trim() || "";

  const categories = await prisma.category.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    include: { children: { select: { id: true } } },
  });
  const activeCat = catSlug ? categories.find((c) => c.slug === catSlug) : undefined;
  const categoryIds = activeCat
    ? [activeCat.id, ...activeCat.children.map((c) => c.id)]
    : undefined;

  const where = {
    ...PUBLIC_ARTICLE_WHERE,
    ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
  };

  const [totalCount, articles] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({
      where,
      orderBy: LATEST_ORDER,
      skip: (pageNum - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { category: { select: { name: true, slug: true } } },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const buildHref = (p: number, cSlug = catSlug) => {
    const qs = new URLSearchParams();
    if (cSlug) qs.set("cat", cSlug);
    if (p > 1) qs.set("page", String(p));
    const q = qs.toString();
    return q ? `/archive?${q}` : "/archive";
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 py-6 space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                <Archive className="w-5 h-5 text-red-700" />
                {activeCat
                  ? `${activeCat.name} समाचार आर्काइव (${totalCount})`
                  : `समाचार आर्काइव — सभी प्रकाशित खबरें (${totalCount})`}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                पिछले महीनों और आज की सभी सत्यापित खबरें तिथि और शहर/श्रेणी अनुसार पढ़ें
              </p>
            </div>
            <Link
              href="/search"
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
            >
              शब्द से खोजें (Search)
            </Link>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Link
              href="/archive"
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                !activeCat
                  ? "bg-red-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              सभी (All)
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={buildHref(1, cat.slug)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  activeCat?.id === cat.id
                    ? "bg-red-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>

        {articles.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            इस पृष्ठ पर कोई प्रकाशित समाचार उपलब्ध नहीं है।
          </div>
        ) : (
          <div className="space-y-3">
            {articles.map((art) => (
              <ArticleCard key={art.id} article={art} variant="horizontal" />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav
            aria-label="Archive Pagination"
            className="flex items-center justify-between bg-white rounded-xl border border-slate-200 px-4 py-3 text-sm"
          >
            <Link
              href={buildHref(Math.max(1, pageNum - 1))}
              aria-disabled={pageNum <= 1}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-medium ${
                pageNum <= 1
                  ? "pointer-events-none opacity-40 border-slate-200 text-slate-400"
                  : "border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              पिछला पेज
            </Link>
            <span className="text-xs font-semibold text-slate-600">
              पेज {pageNum} / {totalPages}
            </span>
            <Link
              href={buildHref(Math.min(totalPages, pageNum + 1))}
              aria-disabled={pageNum >= totalPages}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-medium ${
                pageNum >= totalPages
                  ? "pointer-events-none opacity-40 border-slate-200 text-slate-400"
                  : "border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              अगला पेज
              <ChevronRight className="w-4 h-4" />
            </Link>
          </nav>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
