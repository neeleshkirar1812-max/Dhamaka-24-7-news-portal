import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getSiteAnalyticsReport, type AnalyticsRange } from "@/lib/analytics";

export const dynamic = "force-dynamic";

const ALLOWED_RANGES = new Set<AnalyticsRange>(["today", "7d", "month", "year", "all"]);

export async function GET(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rawRange = (searchParams.get("range") ?? "month").trim() as AnalyticsRange;
  const range: AnalyticsRange = ALLOWED_RANGES.has(rawRange) ? rawRange : "month";

  const yearParam = Number(searchParams.get("year"));
  const monthParam = Number(searchParams.get("month"));
  const categoryId = searchParams.get("categoryId")?.trim() || undefined;
  const query = searchParams.get("q")?.trim() || undefined;

  const report = await getSiteAnalyticsReport({
    range,
    year: Number.isInteger(yearParam) ? yearParam : undefined,
    month: Number.isInteger(monthParam) ? monthParam : undefined,
    categoryId,
    query,
  });

  return NextResponse.json(report);
}
