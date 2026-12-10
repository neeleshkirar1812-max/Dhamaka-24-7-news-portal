import { Film } from "lucide-react";
import { parseRenderableVideo } from "@/lib/article-gallery";

export function NewsVideoPlayer({
  videoUrl,
  title,
  posterUrl,
}: {
  videoUrl?: string | null;
  title: string;
  posterUrl?: string | null;
}) {
  const parsed = parseRenderableVideo(videoUrl);
  if (!parsed) return null;

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-slate-950 overflow-hidden shadow-xs">
      <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center gap-2 text-xs font-bold text-white">
        <Film className="w-4 h-4 text-red-500" />
        <span>समाचार वीडियो (Source News Video)</span>
      </div>
      <div className="aspect-video w-full bg-black">
        {parsed.kind === "iframe" ? (
          <iframe
            src={parsed.url}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <video
            src={parsed.url}
            poster={posterUrl ?? undefined}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full bg-black"
          />
        )}
      </div>
    </section>
  );
}
