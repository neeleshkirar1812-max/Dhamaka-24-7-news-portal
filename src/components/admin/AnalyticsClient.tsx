"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Calendar,
  CalendarDays,
  Download,
  ExternalLink,
  Eye,
  Globe,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsRange } from "@/lib/analytics";

export interface AnalyticsReport {
  range: AnalyticsRange;
  selectedYear: number;
  selectedMonth: number;
  currentYear: number;
  currentMonth: number;
  live: {
    viewsLast15Min: number;
    activeVisitors15Min: number;
    activeVisitors5Min: number;
    topActivePaths: { path: string; hits: number }[];
  };
  summary: {
    todaySiteViews: number;
    todayArticleViews: number;
    currentMonthSiteViews: number;
    currentMonthArticleViews: number;
    selectedMonthSiteViews: number;
    selectedMonthArticleViews: number;
    selectedYearSiteViews: number;
    selectedYearArticleViews: number;
    selectedPeriodSiteViews: number;
    selectedPeriodArticleViews: number;
    allTimeSiteViews: number;
    allTimeArticleViews: number;
  };
  chartSeries: { label: string; key: string; siteViews: number; articleViews: number }[];
  yearlyMonths: { month: number; key: string; label: string; siteViews: number; articleViews: number }[];
  topPages: { path: string; label: string; section: string; views: number }[];
  newsRows: {
    id: string;
    title: string;
    slug: string;
    categoryName: string;
    categoryId: string;
    status: string;
    publishedAt: string | null;
    periodViews: number;
    totalViews: number;
  }[];
  categories: { id: string; name: string }[];
}

const MONTH_OPTIONS = [
  { value: 1, label: "जनवरी (Jan)" },
  { value: 2, label: "फ़रवरी (Feb)" },
  { value: 3, label: "मार्च (Mar)" },
  { value: 4, label: "अप्रैल (Apr)" },
  { value: 5, label: "मई (May)" },
  { value: 6, label: "जून (Jun)" },
  { value: 7, label: "जुलाई (Jul)" },
  { value: 8, label: "अगस्त (Aug)" },
  { value: 9, label: "सितंबर (Sep)" },
  { value: 10, label: "अक्टूबर (Oct)" },
  { value: 11, label: "नवंबर (Nov)" },
  { value: 12, label: "दिसंबर (Dec)" },
];

const RANGE_TABS: { value: AnalyticsRange; label: string }[] = [
  { value: "today", label: "आज (Today)" },
  { value: "7d", label: "7 दिन (7D)" },
  { value: "month", label: "पूरा महीना (Month)" },
  { value: "year", label: "पूरा साल (Year)" },
  { value: "all", label: "कुल (All-Time)" },
];

const emptySubscribe = () => () => {};

export function AnalyticsClient({ initialData }: { initialData: AnalyticsReport }) {
  const [range, setRange] = useState<AnalyticsRange>(initialData.range);
  const [year, setYear] = useState<number>(initialData.selectedYear);
  const [month, setMonth] = useState<number>(initialData.selectedMonth);
  const [categoryId, setCategoryId] = useState<string>("");
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [data, setData] = useState<AnalyticsReport>(initialData);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isInitialMount = useRef(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        range,
        year: String(year),
        month: String(month),
      });
      if (categoryId) params.set("categoryId", categoryId);
      if (searchQuery) params.set("q", searchQuery);

      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as AnalyticsReport;
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, [range, year, month, categoryId, searchQuery]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    void loadAnalytics();
  }, [loadAnalytics]);

  const yearChoices = [
    data.currentYear - 1,
    data.currentYear,
    data.currentYear + 1,
  ];
  const maxPeriodNewsViews = Math.max(1, ...data.newsRows.map((n) => n.periodViews));

  function exportCsv() {
    const header = [
      "Rank",
      "Article Title",
      "Category",
      "Status",
      "Period Views",
      "All-Time Views",
      "URL",
    ];
    const rows = data.newsRows.map((row, idx) => [
      String(idx + 1),
      `"${row.title.replace(/"/g, '""')}"`,
      `"${row.categoryName.replace(/"/g, '""')}"`,
      row.status,
      String(row.periodViews),
      String(row.totalViews),
      `https://dhamaka24x7-news.duckdns.org/news/${row.slug}`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dhamaka-views-${range}-${year}-${String(month).padStart(2, "0")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-red-700" />
            Site Views & News Analytics
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            वेबसाइट के लाइव, मासिक (Month), वार्षिक (Year) और न्यूज़-वार views की पूरी रिपोर्ट
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAnalytics()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={data.newsRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Live 15-Minute Traffic Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            LIVE (15 Min)
          </span>
          <div className="text-sm">
            <span className="font-bold text-lg">{data.live.activeVisitors15Min}</span>{" "}
            <span className="text-slate-300">active readers</span>
            <span className="text-slate-500 mx-2">·</span>
            <span className="font-semibold text-amber-300">{data.live.viewsLast15Min} views</span>{" "}
            <span className="text-slate-400 text-xs">
              ({data.live.activeVisitors5Min} active in last 5m)
            </span>
          </div>
        </div>
        {data.live.topActivePaths.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="text-slate-400">Active pages:</span>
            {data.live.topActivePaths.slice(0, 3).map((p) => (
              <span
                key={p.path}
                className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 max-w-[180px] truncate"
                title={p.path}
              >
                {p.path} ({p.hits})
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Range + Month / Year Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setRange(t.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                range === t.value
                  ? "bg-red-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg"
          >
            {yearChoices.map((y) => (
              <option key={y} value={y}>
                साल {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Month"
            value={month}
            onChange={(e) => {
              setMonth(Number(e.target.value));
              if (range !== "month") setRange("month");
            }}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1.5">
            <span>Today&apos;s Views (आज के)</span>
            <Eye className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {data.summary.todaySiteViews.toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {data.summary.todayArticleViews.toLocaleString("en-IN")} news article views
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1.5">
            <span>
              {MONTH_OPTIONS[data.selectedMonth - 1]?.label ?? "Selected Month"} {data.selectedYear}
            </span>
            <Calendar className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {data.summary.selectedMonthSiteViews.toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {data.summary.selectedMonthArticleViews.toLocaleString("en-IN")} news views in selected month
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1.5">
            <span>Year {data.selectedYear} (पूरा साल)</span>
            <CalendarDays className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {data.summary.selectedYearSiteViews.toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {data.summary.selectedYearArticleViews.toLocaleString("en-IN")} news views in {data.selectedYear}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1.5">
            <span>All-Time Site Views (कुल)</span>
            <Globe className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {data.summary.allTimeSiteViews.toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {data.summary.allTimeArticleViews.toLocaleString("en-IN")} total article reads
          </div>
        </div>
      </div>

      {/* Views Trend Chart + Top Site Pages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-slate-900">
                {range === "year"
                  ? `Monthly Traffic — ${data.selectedYear} (जनवरी–दिसंबर)`
                  : range === "month"
                    ? `Daily Traffic — ${MONTH_OPTIONS[data.selectedMonth - 1]?.label} ${data.selectedYear}`
                    : range === "7d"
                      ? "Last 7 Days Views"
                      : range === "today"
                        ? "Today's Views"
                        : "Last 12 Months Trend"}
              </h2>
              <p className="text-xs text-slate-500">
                Selected period: {data.summary.selectedPeriodSiteViews.toLocaleString("en-IN")} site views ·{" "}
                {data.summary.selectedPeriodArticleViews.toLocaleString("en-IN")} news reads
              </p>
            </div>
            <Activity className="w-4 h-4 text-red-600" />
          </div>

          <div className="h-72 w-full min-w-0">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#475569" }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="siteViews" name="Site Views (कुल पेज)" fill="#b91c1c" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="articleViews" name="News Reads (खबरें)" fill="#0f172a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-lg bg-slate-50 animate-pulse" />
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="font-semibold text-slate-900 mb-1">Top Site Pages (कहाँ Traffic आया)</h2>
          <p className="text-xs text-slate-500 mb-4">
            Selected period में किस पेज पर कितने views आए
          </p>
          {data.topPages.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Site-wide path tracking active — homepage/category visits will appear here automatically.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-68 overflow-y-auto pr-1">
              {data.topPages.map((pg) => (
                <div
                  key={pg.path}
                  className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate" title={pg.path}>
                      {pg.label}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {pg.section} · {pg.path}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded whitespace-nowrap">
                    {pg.views.toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Yearly Month-by-Month Grid */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-semibold text-slate-900">
              Month-by-Month Summary — {data.selectedYear} (हर महीने का हिसाब)
            </h2>
            <p className="text-xs text-slate-500">
              किसी भी महीने पर क्लिक करके उस महीने के दिन-वार और न्यूज़-वार views देखें
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {data.yearlyMonths.map((m) => {
            const isSelected = range === "month" && month === m.month;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setMonth(m.month);
                  setRange("month");
                }}
                className={`text-left p-3 rounded-lg border transition cursor-pointer ${
                  isSelected
                    ? "bg-red-50 border-red-600"
                    : "bg-slate-50/60 border-slate-200 hover:border-red-300"
                }`}
              >
                <div className="text-xs font-bold text-slate-700">{m.label}</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  {m.siteViews.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] text-slate-500">
                  {m.articleViews.toLocaleString("en-IN")} news views
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* News-wise Views Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">
              News-wise Views Breakdown (कौन-सी न्यूज़ पर कितने Views आए)
            </h2>
            <p className="text-xs text-slate-500">
              Filter by headline or category for{" "}
              <span className="font-semibold text-slate-700">
                {range === "today"
                  ? "Today"
                  : range === "7d"
                    ? "Last 7 Days"
                    : range === "month"
                      ? `${MONTH_OPTIONS[month - 1]?.label} ${year}`
                      : range === "year"
                        ? `Year ${year}`
                        : "All-Time"}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="">सभी श्रेणियाँ (All Categories)</option>
              {data.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchInput);
              }}
              className="flex items-center gap-1.5"
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (!e.target.value) setSearchQuery("");
                  }}
                  placeholder="खबर खोजें..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg w-48"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>
        </div>

        {data.newsRows.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            इस अवधि या फ़िल्टर के लिए कोई news views डेटा नहीं मिला।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2.5 pr-3">#</th>
                  <th className="py-2.5 pr-3">News Headline (खबर)</th>
                  <th className="py-2.5 pr-3">Category</th>
                  <th className="py-2.5 pr-3">Published</th>
                  <th className="py-2.5 px-3 text-right">Period Views</th>
                  <th className="py-2.5 px-3 text-right">Total Views</th>
                  <th className="py-2.5 pl-3 w-28">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.newsRows.map((row, idx) => {
                  const pct = Math.round((row.periodViews / maxPeriodNewsViews) * 100);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 text-xs font-semibold text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 max-w-md">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/admin/articles/${row.id}`}
                            className="font-medium text-slate-900 hover:text-red-700 line-clamp-2"
                          >
                            {row.title}
                          </Link>
                          <a
                            href={`/news/${row.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-red-700 flex-shrink-0"
                            title="View live news"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600 whitespace-nowrap">
                        {row.categoryName}
                      </td>
                      <td suppressHydrationWarning className="py-2.5 pr-3 text-xs text-slate-500 whitespace-nowrap">
                        {row.publishedAt
                          ? new Date(row.publishedAt).toLocaleDateString("hi-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              timeZone: "Asia/Kolkata",
                            })
                          : "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-red-700 whitespace-nowrap">
                        {row.periodViews.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-800 whitespace-nowrap">
                        {row.totalViews.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 pl-3">
                        <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-600 rounded-full"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
