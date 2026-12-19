import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { normalizeTrackPath, recordLiveHit } from "@/lib/analytics";

const ViewSchema = z.object({
  articleId: z.string().min(1).max(64).optional(),
  path: z.string().min(1).max(200).optional(),
});

const BOT_UA_RE = /Googlebot|Mediapartners-Google|AdsBot-Google|bingbot|YandexBot|Baiduspider|DuckDuckBot|SemrushBot|AhrefsBot|GoogleOther/i;

export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") ?? "";
    if (BOT_UA_RE.test(ua)) {
      return NextResponse.json({ ok: true, skippedBot: true });
    }

    const body = await req.json();
    const { articleId, path } = ViewSchema.parse(body);
    if (!articleId && !path) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const ip = getClientIp(req.headers);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const normPath = path ? normalizeTrackPath(path) : null;
    if (normPath) {
      recordLiveHit(ip, normPath, articleId);
      const siteRate = checkRateLimit(`siteview:${ip}:${normPath}`, 1, 10 * 60 * 1000);
      if (siteRate.allowed) {
        await prisma.siteView.upsert({
          where: { path_date: { path: normPath, date: today } },
          update: { count: { increment: 1 } },
          create: { path: normPath, date: today, count: 1 },
        });
      }
    }

    if (articleId) {
      if (!normPath) {
        recordLiveHit(ip, `/news/${articleId}`, articleId);
      }
      const artRate = checkRateLimit(`view:${ip}:${articleId}`, 1, 10 * 60 * 1000);
      if (artRate.allowed) {
        await prisma.$transaction([
          prisma.article.update({
            where: { id: articleId },
            data: { views: { increment: 1 } },
          }),
          prisma.articleView.upsert({
            where: { articleId_date: { articleId, date: today } },
            update: { count: { increment: 1 } },
            create: { articleId, date: today, count: 1 },
          }),
        ]);
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
