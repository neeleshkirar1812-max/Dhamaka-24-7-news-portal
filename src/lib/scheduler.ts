import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { maybeTriggerScheduledAutoNews } from "@/lib/auto-news/daemon";

/**
 * Checks for scheduled DRAFT articles whose scheduledAt <= now and publishes them.
 * Also acts as a traffic-triggered fallback for environments recovering from sleep.
 */
export async function publishScheduledArticles(): Promise<number> {
  const now = new Date();
  const due = await prisma.article.findMany({
    where: {
      status: "DRAFT",
      deletedAt: null,
      scheduledAt: { lte: now },
    },
    select: {
      id: true,
      slug: true,
      scheduledAt: true,
      category: { select: { slug: true } },
    },
  });

  for (const art of due) {
    await prisma.article.update({
      where: { id: art.id },
      data: {
        status: "PUBLISHED",
        publishedAt: art.scheduledAt ?? now,
      },
    });
    revalidatePath("/");
    revalidatePath(`/news/${art.slug}`);
    revalidatePath(`/category/${art.category.slug}`);
  }

  void maybeTriggerScheduledAutoNews("scheduler");

  return due.length;
}
