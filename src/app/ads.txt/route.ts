import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const setting = await prisma.setting.findUnique({ where: { key: "adsTxt" } });
  const saved = setting?.value?.trim() ?? "";
  const pubId = env.adsenseClientId.trim().replace(/^ca-/, "");
  const fallback = /^pub-\d{10,20}$/.test(pubId)
    ? `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`
    : "# ads.txt\n";
  const content = saved && !saved.startsWith("# Placeholder") ? `${saved}\n` : fallback;
  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
