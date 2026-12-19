import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getAiStatus } from "@/lib/ai";
import { getDashboardViewsSummary } from "@/lib/analytics";
import {
  Activity,
  BarChart3,
  Calendar,
  CalendarDays,
  ExternalLink,
  Eye,
  FileText,
  IndianRupee,
  Sparkles,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [
    totalArticles,
    publishedCount,
    draftCount,
    unpublishedCount,
    todayManualRev,
    aiStatus,
    recentArticles,
    viewsSummary,
  ] = await Promise.all([
    prisma.article.count({ where: { deletedAt: null } }),
    prisma.article.count({ where: { status: "PUBLISHED", deletedAt: null } }),
    prisma.article.count({ where: { status: "DRAFT", deletedAt: null } }),
    prisma.article.count({ where: { status: "UNPUBLISHED", deletedAt: null } }),
    prisma.revenueEntry.aggregate({
      where: { date: { gte: startOfDay } },
      _sum: { amount: true },
    }),
    getAiStatus(),
    prisma.article.findMany({
      where: { deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 6,
      include: { category: true },
    }),
    getDashboardViewsSummary(),
  ]);

  const cards = [
    {
      label: "Today's Site Views (आज)",
      value: `${viewsSummary.today.siteViews.toLocaleString("en-IN")}`,
      sub: `${viewsSummary.today.articleViews.toLocaleString("en-IN")} news reads · ${viewsSummary.live.activeVisitors15Min} active (15m)`,
      icon: Eye,
      href: "/admin/analytics?range=today",
    },
    {
      label: "This Month Views (इस महीने)",
      value: `${viewsSummary.month.siteViews.toLocaleString("en-IN")}`,
      sub: `${viewsSummary.month.articleViews.toLocaleString("en-IN")} news article reads this month`,
      icon: Calendar,
      href: "/admin/analytics?range=month",
    },
    {
      label: "This Year Views (इस साल)",
      value: `${viewsSummary.year.siteViews.toLocaleString("en-IN")}`,
      sub: `${viewsSummary.allTime.siteViews.toLocaleString("en-IN")} all-time total views`,
      icon: CalendarDays,
      href: "/admin/analytics?range=year",
    },
    {
      label: "Articles (Pub / Draft / Unpub)",
      value: `${totalArticles}`,
      sub: `${publishedCount} published · ${draftCount} drafts · ${unpublishedCount} unpublished`,
      icon: FileText,
      href: "/admin/articles",
    },
  ];

  const secondaryCards = [
    {
      label: "Live Traffic (पिछले 15 मिनट)",
      value: `${viewsSummary.live.viewsLast15Min} views`,
      sub: `${viewsSummary.live.activeVisitors15Min} active readers (${viewsSummary.live.activeVisitors5Min} in last 5m)`,
      icon: Activity,
    },
    {
      label: "Today's Manual Revenue",
      value: `₹${(todayManualRev._sum.amount ?? 0).toFixed(2)}`,
      sub: "See Ads & Revenue for CPM/CPC + AdSense",
      icon: IndianRupee,
    },
    {
      label: "AI Usage Today",
      value: `${aiStatus.todayCalls} / ${aiStatus.dailyLimit}`,
      sub: aiStatus.enabled
        ? `${aiStatus.todayInputTokens + aiStatus.todayOutputTokens} tokens · ${aiStatus.model}`
        : "AI assistant currently inactive",
      icon: Sparkles,
    },
  ];

  const topNewsRows =
    viewsSummary.topNewsThisMonth.length > 0
      ? viewsSummary.topNewsThisMonth.map((n) => ({
          id: n.id,
          title: n.title,
          slug: n.slug,
          categoryName: n.categoryName,
          todayViews: n.todayViews,
          monthViews: n.monthViews,
          totalViews: n.totalViews,
        }))
      : viewsSummary.allTimeTopArticles.map((a) => ({
          id: a.id,
          title: a.title,
          slug: a.slug,
          categoryName: a.category.name,
          todayViews: 0,
          monthViews: 0,
          totalViews: a.views,
        }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Editorial Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live site traffic, monthly/yearly view counts, and top-performing news stories
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/analytics"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg"
          >
            <BarChart3 className="w-4 h-4" />
            Site & News Analytics
          </Link>
          <Link
            href="/admin/auto-news"
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
          >
            AI News Desk
          </Link>
          <Link
            href="/admin/articles/new"
            className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg"
          >
            Write New Story
          </Link>
        </div>
      </div>

      {/* Primary View & Article KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:border-red-300 transition block"
            >
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
                <span>{c.label}</span>
                <Icon className="w-4 h-4 text-red-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{c.value}</div>
              <div className="text-xs text-slate-500 mt-1">{c.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* Secondary Live / Revenue / AI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {secondaryCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1.5">
                <span>{c.label}</span>
                <Icon className="w-4 h-4 text-red-600" />
              </div>
              <div className="text-xl font-bold text-slate-900">{c.value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{c.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Top Viewed News Stories */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-semibold text-slate-900">
              Top Viewed News Stories (किस न्यूज़ पर कितने Views आए)
            </h2>
            <p className="text-xs text-slate-500">
              Today, monthly, and total views breakdown per article
            </p>
          </div>
          <Link
            href="/admin/analytics"
            className="text-xs text-red-700 font-semibold hover:underline"
          >
            Full Month / Year Report →
          </Link>
        </div>

        {topNewsRows.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No article views recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">News Headline</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 px-3 text-right">Today</th>
                  <th className="py-2 px-3 text-right">This Month</th>
                  <th className="py-2 pl-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topNewsRows.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 text-xs font-semibold text-slate-400">{idx + 1}</td>
                    <td className="py-2.5 pr-3 max-w-md">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/articles/${item.id}`}
                          className="font-medium text-slate-900 hover:text-red-700 line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <a
                          href={`/news/${item.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-red-700 flex-shrink-0"
                          title="Open article"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600 whitespace-nowrap">
                      {item.categoryName}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {item.todayViews.toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-red-700 whitespace-nowrap">
                      {item.monthViews.toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-bold text-slate-900 whitespace-nowrap">
                      {item.totalViews.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recently Updated Articles */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-slate-900">Recently Updated Articles</h2>
          <Link href="/admin/articles" className="text-xs text-red-700 font-medium hover:underline">
            View all
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {recentArticles.map((art) => (
            <div key={art.id} className="py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <Link
                  href={`/admin/articles/${art.id}`}
                  className="font-medium text-sm text-slate-900 hover:text-red-700 truncate block"
                >
                  {art.title}
                </Link>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                  <span>{art.category.name}</span>
                  <span>·</span>
                  <span>{art.views} views</span>
                  {art.aiAssisted && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-medium">
                      AI-assisted
                    </span>
                  )}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-xs font-semibold ${
                  art.status === "PUBLISHED"
                    ? "bg-emerald-50 text-emerald-700"
                    : art.status === "DRAFT"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {art.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
