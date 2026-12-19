import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

export type AnalyticsRange = "today" | "7d" | "month" | "year" | "all";

interface LiveHit {
  visitorHash: string;
  path: string;
  articleId?: string;
  ts: number;
}

const LIVE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LIVE_HITS = 2000;
const globalForLive = globalThis as unknown as { __dhamakaLiveHits?: LiveHit[] };
const liveHits: LiveHit[] = globalForLive.__dhamakaLiveHits ?? [];
if (!globalForLive.__dhamakaLiveHits) {
  globalForLive.__dhamakaLiveHits = liveHits;
}

export function normalizeTrackPath(rawPath: string): string | null {
  const clean = rawPath.split(/[?#]/)[0]?.trim() ?? "";
  if (!clean || !clean.startsWith("/")) return null;
  if (
    clean.startsWith("/admin") ||
    clean.startsWith("/api") ||
    clean.startsWith("/_next") ||
    clean.startsWith("/uploads") ||
    clean === "/ads.txt" ||
    clean === "/robots.txt" ||
    clean === "/sitemap.xml" ||
    clean === "/news-sitemap.xml" ||
    clean === "/rss.xml"
  ) {
    return null;
  }
  const normalized = clean.length > 1 ? clean.replace(/\/+$/, "") : "/";
  return normalized.slice(0, 160);
}

export function recordLiveHit(ip: string, path: string, articleId?: string): void {
  const now = Date.now();
  const cutoff = now - LIVE_WINDOW_MS;
  while (liveHits.length > 0 && liveHits[0]!.ts < cutoff) {
    liveHits.shift();
  }
  const visitorHash = createHash("sha256").update(ip).digest("hex").slice(0, 12);
  liveHits.push({ visitorHash, path, articleId, ts: now });
  if (liveHits.length > MAX_LIVE_HITS) {
    liveHits.splice(0, liveHits.length - MAX_LIVE_HITS);
  }
}

export function getLiveTrafficSnapshot() {
  const now = Date.now();
  const cutoff15 = now - LIVE_WINDOW_MS;
  const cutoff5 = now - 5 * 60 * 1000;
  while (liveHits.length > 0 && liveHits[0]!.ts < cutoff15) {
    liveHits.shift();
  }

  const visitors15 = new Set<string>();
  const visitors5 = new Set<string>();
  const pathCounts = new Map<string, number>();

  for (const hit of liveHits) {
    visitors15.add(hit.visitorHash);
    if (hit.ts >= cutoff5) visitors5.add(hit.visitorHash);
    pathCounts.set(hit.path, (pathCounts.get(hit.path) ?? 0) + 1);
  }

  const topActivePaths = Array.from(pathCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([path, hits]) => ({ path, hits }));

  return {
    viewsLast15Min: liveHits.length,
    activeVisitors15Min: visitors15.size,
    activeVisitors5Min: visitors5.size,
    topActivePaths,
  };
}

function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function combineDailyTotals(
  siteRows: { date: Date; count: number }[],
  articleRows: { date: Date; count: number }[]
) {
  const byDay = new Map<string, { site: number; article: number }>();

  for (const r of siteRows) {
    const k = dayKey(r.date);
    const cur = byDay.get(k) ?? { site: 0, article: 0 };
    cur.site += r.count;
    byDay.set(k, cur);
  }
  for (const r of articleRows) {
    const k = dayKey(r.date);
    const cur = byDay.get(k) ?? { site: 0, article: 0 };
    cur.article += r.count;
    byDay.set(k, cur);
  }

  let totalSiteViews = 0;
  let totalArticleViews = 0;
  for (const v of byDay.values()) {
    // Include pre-SiteView historical article views seamlessly without double-counting
    totalSiteViews += Math.max(v.site, v.article);
    totalArticleViews += v.article;
  }

  return { byDay, totalSiteViews, totalArticleViews };
}

export function describePagePath(path: string): { label: string; section: string } {
  if (path === "/") return { label: "होमपेज (Homepage)", section: "Homepage" };
  if (path.startsWith("/news/")) {
    return {
      label: decodeURIComponent(path.replace(/^\/news\//, "")).replace(/-/g, " "),
      section: "News Article",
    };
  }
  if (path.startsWith("/category/")) {
    return {
      label: `श्रेणी: ${decodeURIComponent(path.replace(/^\/category\//, ""))}`,
      section: "Category / City",
    };
  }
  if (path.startsWith("/search")) return { label: "खोज पेज (Search)", section: "Search" };
  if (path === "/about") return { label: "हमारे बारे में (About)", section: "Policy / Info" };
  if (path === "/contact") return { label: "संपर्क करें (Contact)", section: "Policy / Info" };
  if (path === "/privacy-policy") return { label: "गोपनीयता नीति (Privacy)", section: "Policy / Info" };
  if (path === "/terms") return { label: "नियम और शर्तें (Terms)", section: "Policy / Info" };
  if (path === "/disclaimer") return { label: "अस्वीकरण (Disclaimer)", section: "Policy / Info" };
  return { label: path, section: "Other" };
}

export async function getDashboardViewsSummary() {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const startOfYear = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);

  const [
    yearSiteRows,
    yearArticleRows,
    allSiteAgg,
    allArticleTotalAgg,
    todayTopArticleGroups,
    monthTopArticleGroups,
    allTimeTopArticles,
  ] = await Promise.all([
    prisma.siteView.findMany({
      where: { date: { gte: startOfYear } },
      select: { date: true, count: true },
    }),
    prisma.articleView.findMany({
      where: { date: { gte: startOfYear } },
      select: { date: true, count: true },
    }),
    prisma.siteView.aggregate({ _sum: { count: true } }),
    prisma.article.aggregate({
      where: { deletedAt: null },
      _sum: { views: true },
    }),
    prisma.articleView.groupBy({
      by: ["articleId"],
      where: { date: { gte: startOfDay } },
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } },
      take: 6,
    }),
    prisma.articleView.groupBy({
      by: ["articleId"],
      where: { date: { gte: startOfMonth } },
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } },
      take: 6,
    }),
    prisma.article.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      orderBy: { views: "desc" },
      take: 6,
      select: {
        id: true,
        title: true,
        slug: true,
        views: true,
        publishedAt: true,
        category: { select: { name: true } },
      },
    }),
  ]);

  const todayCombined = combineDailyTotals(
    yearSiteRows.filter((r) => r.date >= startOfDay),
    yearArticleRows.filter((r) => r.date >= startOfDay)
  );
  const monthCombined = combineDailyTotals(
    yearSiteRows.filter((r) => r.date >= startOfMonth),
    yearArticleRows.filter((r) => r.date >= startOfMonth)
  );
  const yearCombined = combineDailyTotals(yearSiteRows, yearArticleRows);

  // Merge all-time baseline + any non-article SiteView counts
  const allTimeArticleViews = allArticleTotalAgg._sum.views ?? 0;
  const allTimeSiteViews = Math.max(allSiteAgg._sum.count ?? 0, allTimeArticleViews);

  // Hydrate today + month top articles cleanly
  const topIds = Array.from(
    new Set([
      ...todayTopArticleGroups.map((g) => g.articleId),
      ...monthTopArticleGroups.map((g) => g.articleId),
    ])
  );
  const topMeta = topIds.length
    ? await prisma.article.findMany({
        where: { id: { in: topIds }, deletedAt: null },
        select: {
          id: true,
          title: true,
          slug: true,
          views: true,
          category: { select: { name: true } },
        },
      })
    : [];
  const metaMap = new Map(topMeta.map((a) => [a.id, a]));
  const todayMap = new Map(todayTopArticleGroups.map((g) => [g.articleId, g._sum.count ?? 0]));

  const topNewsThisMonth = monthTopArticleGroups
    .map((g) => {
      const meta = metaMap.get(g.articleId);
      if (!meta) return null;
      return {
        id: meta.id,
        title: meta.title,
        slug: meta.slug,
        categoryName: meta.category.name,
        todayViews: todayMap.get(g.articleId) ?? 0,
        monthViews: g._sum.count ?? 0,
        totalViews: meta.views,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 5);

  return {
    live: getLiveTrafficSnapshot(),
    today: {
      siteViews: todayCombined.totalSiteViews,
      articleViews: todayCombined.totalArticleViews,
    },
    month: {
      siteViews: monthCombined.totalSiteViews,
      articleViews: monthCombined.totalArticleViews,
    },
    year: {
      siteViews: yearCombined.totalSiteViews,
      articleViews: yearCombined.totalArticleViews,
    },
    allTime: {
      siteViews: allTimeSiteViews,
      articleViews: allTimeArticleViews,
    },
    topNewsThisMonth,
    allTimeTopArticles,
  };
}

export async function getSiteAnalyticsReport(opts: {
  range?: AnalyticsRange;
  year?: number;
  month?: number; // 1..12
  categoryId?: string;
  query?: string;
}) {
  const now = new Date();
  const range: AnalyticsRange = opts.range ?? "month";
  const selectedYear =
    opts.year && opts.year >= 2020 && opts.year <= 2100 ? opts.year : now.getFullYear();
  const selectedMonth =
    opts.month && opts.month >= 1 && opts.month <= 12 ? opts.month : now.getMonth() + 1;

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const sevenDaysStart = new Date(todayStart);
  sevenDaysStart.setDate(sevenDaysStart.getDate() - 6);

  const selMonthStart = new Date(selectedYear, selectedMonth - 1, 1, 0, 0, 0, 0);
  const selMonthEnd = new Date(selectedYear, selectedMonth, 1, 0, 0, 0, 0);

  const selYearStart = new Date(selectedYear, 0, 1, 0, 0, 0, 0);
  const selYearEnd = new Date(selectedYear + 1, 0, 1, 0, 0, 0, 0);

  const activeStart =
    range === "today"
      ? todayStart
      : range === "7d"
        ? sevenDaysStart
        : range === "month"
          ? selMonthStart
          : range === "year"
            ? selYearStart
            : undefined;
  const activeEnd =
    range === "month" ? selMonthEnd : range === "year" ? selYearEnd : undefined;

  const activeDateFilter =
    activeStart || activeEnd
      ? {
          ...(activeStart ? { gte: activeStart } : {}),
          ...(activeEnd ? { lt: activeEnd } : {}),
        }
      : undefined;

  const currentYearStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

  const [
    selYearSiteRows,
    selYearArticleRows,
    curYearSiteRows,
    curYearArticleRows,
    allSiteRows,
    allArticleDailyRows,
    allTimeArticleSum,
    topSitePaths,
    periodArticleViews,
    categories,
  ] = await Promise.all([
    prisma.siteView.findMany({
      where: { date: { gte: selYearStart, lt: selYearEnd } },
      select: { date: true, count: true },
    }),
    prisma.articleView.findMany({
      where: { date: { gte: selYearStart, lt: selYearEnd } },
      select: { date: true, count: true },
    }),
    selectedYear === now.getFullYear()
      ? Promise.resolve([])
      : prisma.siteView.findMany({
          where: { date: { gte: currentYearStart } },
          select: { date: true, count: true },
        }),
    selectedYear === now.getFullYear()
      ? Promise.resolve([])
      : prisma.articleView.findMany({
          where: { date: { gte: currentYearStart } },
          select: { date: true, count: true },
        }),
    range === "all"
      ? prisma.siteView.findMany({ select: { date: true, count: true } })
      : Promise.resolve([]),
    range === "all"
      ? prisma.articleView.findMany({ select: { date: true, count: true } })
      : Promise.resolve([]),
    prisma.article.aggregate({ where: { deletedAt: null }, _sum: { views: true } }),
    prisma.siteView.groupBy({
      by: ["path"],
      where: activeDateFilter ? { date: activeDateFilter } : undefined,
      _sum: { count: true },
      orderBy: { _sum: { count: "desc" } },
      take: 15,
    }),
    range !== "all"
      ? prisma.articleView.groupBy({
          by: ["articleId"],
          where: activeDateFilter ? { date: activeDateFilter } : undefined,
          _sum: { count: true },
          orderBy: { _sum: { count: "desc" } },
          take: 120,
        })
      : Promise.resolve([]),
    prisma.category.findMany({
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const effectiveCurYearSite =
    selectedYear === now.getFullYear() ? selYearSiteRows : curYearSiteRows;
  const effectiveCurYearArticle =
    selectedYear === now.getFullYear() ? selYearArticleRows : curYearArticleRows;

  const todayKPI = combineDailyTotals(
    effectiveCurYearSite.filter((r) => r.date >= todayStart),
    effectiveCurYearArticle.filter((r) => r.date >= todayStart)
  );
  const currentMonthKPI = combineDailyTotals(
    effectiveCurYearSite.filter((r) => r.date >= currentMonthStart),
    effectiveCurYearArticle.filter((r) => r.date >= currentMonthStart)
  );
  const selectedMonthKPI = combineDailyTotals(
    selYearSiteRows.filter((r) => r.date >= selMonthStart && r.date < selMonthEnd),
    selYearArticleRows.filter((r) => r.date >= selMonthStart && r.date < selMonthEnd)
  );
  const selectedYearKPI = combineDailyTotals(selYearSiteRows, selYearArticleRows);

  const allCombinedKPI =
    range === "all"
      ? combineDailyTotals(allSiteRows, allArticleDailyRows)
      : {
          byDay: new Map<string, { site: number; article: number }>(),
          totalSiteViews: 0,
          totalArticleViews: 0,
        };

  // Build chart series
  let chartSeries: { label: string; key: string; siteViews: number; articleViews: number }[] = [];

  if (range === "year") {
    const monthly = new Map<string, { site: number; article: number }>();
    for (let m = 1; m <= 12; m++) {
      monthly.set(`${selectedYear}-${String(m).padStart(2, "0")}`, { site: 0, article: 0 });
    }
    const { byDay } = selectedYearKPI;
    for (const [dStr, val] of byDay.entries()) {
      const mStr = dStr.slice(0, 7);
      const cur = monthly.get(mStr);
      if (cur) {
        cur.site += Math.max(val.site, val.article);
        cur.article += val.article;
      }
    }
    chartSeries = Array.from(monthly.entries()).map(([k, v], idx) => ({
      label: MONTH_NAMES_SHORT[idx] ?? k,
      key: k,
      siteViews: v.site,
      articleViews: v.article,
    }));
  } else if (range === "month") {
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const { byDay } = selectedMonthKPI;
    for (let day = 1; day <= daysInMonth; day++) {
      const k = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const val = byDay.get(k) ?? { site: 0, article: 0 };
      chartSeries.push({
        label: String(day),
        key: k,
        siteViews: Math.max(val.site, val.article),
        articleViews: val.article,
      });
    }
  } else if (range === "7d" || range === "today") {
    const daysCount = range === "today" ? 1 : 7;
    const base = combineDailyTotals(
      effectiveCurYearSite.filter((r) => r.date >= (range === "today" ? todayStart : sevenDaysStart)),
      effectiveCurYearArticle.filter((r) => r.date >= (range === "today" ? todayStart : sevenDaysStart))
    );
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - i);
      const k = dayKey(d);
      const val = base.byDay.get(k) ?? { site: 0, article: 0 };
      chartSeries.push({
        label: `${d.getDate()} ${MONTH_NAMES_SHORT[d.getMonth()]}`,
        key: k,
        siteViews: Math.max(val.site, val.article),
        articleViews: val.article,
      });
    }
  } else {
    // All-time monthly series across observed data
    const monthly = new Map<string, { site: number; article: number }>();
    for (const [dStr, val] of allCombinedKPI.byDay.entries()) {
      const mStr = dStr.slice(0, 7);
      const cur = monthly.get(mStr) ?? { site: 0, article: 0 };
      cur.site += Math.max(val.site, val.article);
      cur.article += val.article;
      monthly.set(mStr, cur);
    }
    chartSeries = Array.from(monthly.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([k, v]) => {
        const [y, m] = k.split("-");
        const mLabel = MONTH_NAMES_SHORT[Number(m) - 1] ?? m;
        return {
          label: `${mLabel} ${y?.slice(2)}`,
          key: k,
          siteViews: v.site,
          articleViews: v.article,
        };
      });
  }

  // Monthly breakdown for the selected year (always useful to render clickable 12-month cards)
  const yearlyMonthsMap = new Map<string, { site: number; article: number }>();
  for (let m = 1; m <= 12; m++) {
    yearlyMonthsMap.set(`${selectedYear}-${String(m).padStart(2, "0")}`, { site: 0, article: 0 });
  }
  for (const [dStr, val] of selectedYearKPI.byDay.entries()) {
    const cur = yearlyMonthsMap.get(dStr.slice(0, 7));
    if (cur) {
      cur.site += Math.max(val.site, val.article);
      cur.article += val.article;
    }
  }
  const yearlyMonths = Array.from(yearlyMonthsMap.entries()).map(([k, v], idx) => ({
    month: idx + 1,
    key: k,
    label: MONTH_NAMES_SHORT[idx] ?? k,
    siteViews: v.site,
    articleViews: v.article,
  }));

  // News breakdown for active period
  const trimmedQ = opts.query?.trim() ?? "";
  const articleWhereBase = {
    deletedAt: null,
    ...(opts.categoryId ? { categoryId: opts.categoryId } : {}),
    ...(trimmedQ ? { title: { contains: trimmedQ } } : {}),
  };

  let newsRows: {
    id: string;
    title: string;
    slug: string;
    categoryName: string;
    categoryId: string;
    status: string;
    publishedAt: string | null;
    periodViews: number;
    totalViews: number;
  }[] = [];

  if (range === "all") {
    const items = await prisma.article.findMany({
      where: articleWhereBase,
      orderBy: { views: "desc" },
      take: 80,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        publishedAt: true,
        createdAt: true,
        views: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    });
    newsRows = items.map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      categoryName: a.category.name,
      categoryId: a.categoryId,
      status: a.status,
      publishedAt: (a.publishedAt ?? a.createdAt).toISOString(),
      periodViews: a.views,
      totalViews: a.views,
    }));
  } else {
    const periodMap = new Map(periodArticleViews.map((g) => [g.articleId, g._sum.count ?? 0]));
    const ids = periodArticleViews.map((g) => g.articleId);
    const articles = ids.length
      ? await prisma.article.findMany({
          where: { ...articleWhereBase, id: { in: ids } },
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            publishedAt: true,
            createdAt: true,
            views: true,
            categoryId: true,
            category: { select: { name: true } },
          },
        })
      : [];

    newsRows = articles
      .map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        categoryName: a.category.name,
        categoryId: a.categoryId,
        status: a.status,
        publishedAt: (a.publishedAt ?? a.createdAt).toISOString(),
        periodViews: periodMap.get(a.id) ?? 0,
        totalViews: a.views,
      }))
      .sort((a, b) => b.periodViews - a.periodViews || b.totalViews - a.totalViews)
      .slice(0, 80);
  }

  // Selected period aggregate numbers
  const selectedPeriodKPI =
    range === "today"
      ? todayKPI
      : range === "7d"
        ? combineDailyTotals(
            effectiveCurYearSite.filter((r) => r.date >= sevenDaysStart),
            effectiveCurYearArticle.filter((r) => r.date >= sevenDaysStart)
          )
        : range === "month"
          ? selectedMonthKPI
          : range === "year"
            ? selectedYearKPI
            : {
                totalSiteViews: Math.max(allCombinedKPI.totalSiteViews, allTimeArticleSum._sum.views ?? 0),
                totalArticleViews: allTimeArticleSum._sum.views ?? 0,
              };

  const formattedPages = topSitePaths.map((p) => {
    const info = describePagePath(p.path);
    return {
      path: p.path,
      label: info.label,
      section: info.section,
      views: p._sum.count ?? 0,
    };
  });

  const allTimeArticleTotal = allTimeArticleSum._sum.views ?? 0;

  return {
    range,
    selectedYear,
    selectedMonth,
    currentYear: now.getFullYear(),
    currentMonth: now.getMonth() + 1,
    currentMonthKey: monthKey(now),
    live: getLiveTrafficSnapshot(),
    summary: {
      todaySiteViews: todayKPI.totalSiteViews,
      todayArticleViews: todayKPI.totalArticleViews,
      currentMonthSiteViews: currentMonthKPI.totalSiteViews,
      currentMonthArticleViews: currentMonthKPI.totalArticleViews,
      selectedMonthSiteViews: selectedMonthKPI.totalSiteViews,
      selectedMonthArticleViews: selectedMonthKPI.totalArticleViews,
      selectedYearSiteViews: selectedYearKPI.totalSiteViews,
      selectedYearArticleViews: selectedYearKPI.totalArticleViews,
      selectedPeriodSiteViews: selectedPeriodKPI.totalSiteViews,
      selectedPeriodArticleViews: selectedPeriodKPI.totalArticleViews,
      allTimeSiteViews: Math.max(
        allCombinedKPI.totalSiteViews,
        allTimeArticleTotal,
        selectedYearKPI.totalSiteViews
      ),
      allTimeArticleViews: allTimeArticleTotal,
    },
    chartSeries,
    yearlyMonths,
    topPages: formattedPages,
    newsRows,
    categories,
  };
}
