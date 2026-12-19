import { getSiteAnalyticsReport, type AnalyticsRange } from "@/lib/analytics";
import { AnalyticsClient } from "@/components/admin/AnalyticsClient";

export const dynamic = "force-dynamic";

const ALLOWED_RANGES = new Set<AnalyticsRange>(["today", "7d", "month", "year", "all"]);

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; year?: string; month?: string }>;
}) {
  const sp = await searchParams;
  const rawRange = (sp.range ?? "month") as AnalyticsRange;
  const range: AnalyticsRange = ALLOWED_RANGES.has(rawRange) ? rawRange : "month";
  const year = sp.year ? Number(sp.year) : undefined;
  const month = sp.month ? Number(sp.month) : undefined;

  const initialData = await getSiteAnalyticsReport({
    range,
    year: year && Number.isInteger(year) ? year : undefined,
    month: month && Number.isInteger(month) ? month : undefined,
  });

  return <AnalyticsClient initialData={initialData} />;
}
