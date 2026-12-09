import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAiStatus } from "@/lib/ai";

const ALLOWED_KEYS = [
  "siteName",
  "siteTagline",
  "socialFacebook",
  "socialTwitter",
  "socialYoutube",
  "defaultMetaTitle",
  "defaultMetaDescription",
  "adsenseClientId",
  "aiEnabled",
  "aiDailyLimit",
  "autoNewsEnabled",
  "autoNewsAutoPublish",
  "autoNewsMinScore",
  "autoNewsMaxPerRun",
  "autoNewsGenerateImage",
  "autoNewsIntervalMinutes",
] as const;

const SECRET_WRITE_KEYS = [
  "geminiApiKey",
  "anthropicApiKey",
  "autoNewsCronSecret",
] as const;

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [rows, aiStatus] = await Promise.all([
    prisma.setting.findMany({
      where: { key: { in: [...ALLOWED_KEYS] } },
    }),
    getAiStatus(),
  ]);

  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return NextResponse.json({ settings, aiStatus });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = z.record(z.string(), z.string().max(1000)).parse(await req.json());

    const rawAdsense = body.adsenseClientId?.trim();
    if (rawAdsense && !/^(ca-)?pub-\d{8,}$/i.test(rawAdsense)) {
      return NextResponse.json(
        { error: "AdSense Client ID must start with ca-pub- (not an email address)." },
        { status: 400 }
      );
    }

    const rawGemini = body.geminiApiKey?.trim();
    if (rawGemini && (rawGemini.length < 24 || rawGemini.includes("@") || /\s/.test(rawGemini))) {
      return NextResponse.json(
        { error: "Invalid Google Gemini API key format. Paste a valid AIza... key." },
        { status: 400 }
      );
    }

    const rawAnthropic = body.anthropicApiKey?.trim();
    if (rawAnthropic && (!rawAnthropic.startsWith("sk-ant-") || rawAnthropic.length < 24)) {
      return NextResponse.json(
        { error: "Invalid Anthropic API key format." },
        { status: 400 }
      );
    }

    for (const key of ALLOWED_KEYS) {
      if (body[key] !== undefined) {
        await prisma.setting.upsert({
          where: { key },
          update: { value: body[key] },
          create: { key, value: body[key] },
        });
      }
    }

    for (const secretKey of SECRET_WRITE_KEYS) {
      const val = body[secretKey]?.trim();
      if (val) {
        await prisma.setting.upsert({
          where: { key: secretKey },
          update: { value: val },
          create: { key: secretKey, value: val },
        });
      }
    }

    revalidatePath("/");
    const aiStatus = await getAiStatus();
    return NextResponse.json({ ok: true, aiStatus });
  } catch {
    return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  }
}
