"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Flame, Images, Pause, Play } from "lucide-react";
import type { GallerySlide } from "@/lib/article-gallery";

export interface HeroNewsSlide {
  id: string;
  href: string;
  title: string;
  excerpt?: string | null;
  categoryName: string;
  timeText?: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
}

interface ArticleVariantProps {
  variant: "article";
  title: string;
  slides: GallerySlide[];
  defaultCaption?: string | null;
  autoPlayMs?: number;
}

interface HeroNewsVariantProps {
  variant: "hero";
  stories: HeroNewsSlide[];
  autoPlayMs?: number;
}

type ArticlePhotoSliderProps = ArticleVariantProps | HeroNewsVariantProps;

export function ArticlePhotoSlider(props: ArticlePhotoSliderProps) {
  const { variant, autoPlayMs = variant === "hero" ? 4500 : 4000 } = props;
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = variant === "hero" ? props.stories.length : props.slides.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    if (count <= 1 || hovered || userPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, autoPlayMs);

    return () => clearInterval(timer);
  }, [count, hovered, userPaused, autoPlayMs]);

  if (count === 0) return null;

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % count);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) goNext();
    else goPrev();
  }

  if (variant === "hero") {
    const stories = props.stories;

    return (
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="lg:col-span-7 group relative rounded-xl overflow-clip bg-slate-900 min-h-[320px] sm:min-h-[390px] shadow-md"
      >
        {/* Multi-News Auto-Scrolling Track */}
        <div className="absolute inset-0 overflow-clip">
          <div
            className="flex h-full w-full transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${safeIndex * 100}%)` }}
          >
            {stories.map((story, idx) => {
              const HeadingTag = idx === 0 ? "h1" : "h2";
              const isCurrent = idx === safeIndex;

              return (
                <Link
                  key={story.id}
                  href={story.href}
                  tabIndex={isCurrent ? 0 : -1}
                  aria-hidden={!isCurrent}
                  className="w-full h-full flex-shrink-0 relative overflow-clip flex items-end group/slide"
                >
                  {story.imageUrl ? (
                    <img
                      src={story.imageUrl}
                      alt={story.imageAlt || story.title}
                      loading="eager"
                      fetchPriority={idx === 0 ? "high" : "low"}
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover/slide:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-red-950 via-slate-900 to-slate-950 flex items-center justify-center">
                      <span className="text-5xl sm:text-6xl font-black tracking-tight text-white/10 select-none">
                        धमाका 24*7
                      </span>
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/15 pointer-events-none" />

                  <div className="relative z-10 p-5 sm:p-7 pb-11 sm:pb-10 text-white max-w-full">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="inline-block px-2.5 py-0.5 rounded bg-red-700 text-xs font-bold">
                        {story.categoryName}
                      </span>
                      {story.timeText && (
                        <span
                          suppressHydrationWarning
                          className="text-[11px] font-medium text-slate-200 bg-black/45 px-2 py-0.5 rounded"
                        >
                          {story.timeText}
                        </span>
                      )}
                    </div>
                    <HeadingTag className="text-xl sm:text-3xl font-extrabold leading-snug group-hover/slide:text-red-200 transition line-clamp-3">
                      {story.title}
                    </HeadingTag>
                    {story.excerpt && (
                      <p className="text-xs sm:text-sm text-slate-200 mt-2 line-clamp-2">
                        {story.excerpt}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Multi-News Scroller Controls */}
        {count > 1 && (
          <>
            <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 bg-red-700/90 backdrop-blur-xs text-white text-[11px] font-bold px-2.5 py-1 rounded-full shadow-xs pointer-events-none">
              <Flame className="w-3.5 h-3.5" />
              <span>प्रमुख खबरें</span>
            </div>

            <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 bg-black/65 backdrop-blur-xs text-white text-[11px] font-semibold px-2.5 py-1 rounded-full">
              <span>
                {safeIndex + 1} / {count}
              </span>
              <button
                type="button"
                aria-label={userPaused ? "Auto-scroll चालू करें" : "Auto-scroll रोकें"}
                onClick={() => setUserPaused((p) => !p)}
                className="ml-0.5 p-0.5 rounded-full hover:bg-white/20 transition cursor-pointer"
              >
                {userPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              </button>
            </div>

            <button
              type="button"
              aria-label="पिछली खबर (Previous News)"
              onClick={goPrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/55 hover:bg-red-700 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="अगली खबर (Next News)"
              onClick={goNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/55 hover:bg-red-700 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1.5 bg-black/50 backdrop-blur-xs px-2.5 py-1 rounded-full">
              {stories.map((story, idx) => (
                <button
                  key={`${story.id}-dot-${idx}`}
                  type="button"
                  aria-label={`खबर ${idx + 1}: ${story.title}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex ? "w-5 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  // Article Detail Photo Gallery Scroller Variant
  const slides = props.slides;
  const activeSlide = slides[safeIndex];
  const resolvedCaption = activeSlide.caption || props.defaultCaption || null;

  return (
    <figure className="mt-5">
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative overflow-clip rounded-xl border border-slate-200 bg-slate-950 aspect-video max-h-[460px] w-full group"
      >
        <div className="absolute inset-0 overflow-clip pointer-events-none">
          <div
            className="flex h-full w-full transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${safeIndex * 100}%)` }}
          >
            {slides.map((slide, idx) => (
              <div key={`${slide.url}-${idx}`} className="w-full h-full flex-shrink-0">
                <img
                  src={slide.url}
                  alt={slide.alt || props.title}
                  loading={idx === 0 ? "eager" : "lazy"}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        {count > 1 && (
          <>
            <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-black/65 backdrop-blur-xs text-white text-xs font-semibold px-2.5 py-1 rounded-full">
              <Images className="w-3.5 h-3.5 text-red-400" />
              <span>
                फ़ोटो {safeIndex + 1} / {count}
              </span>
              <button
                type="button"
                aria-label={userPaused ? "Auto-scroll चालू करें" : "Auto-scroll रोकें"}
                onClick={() => setUserPaused((p) => !p)}
                className="ml-0.5 p-0.5 rounded-full hover:bg-white/20 transition cursor-pointer"
              >
                {userPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              </button>
            </div>

            <button
              type="button"
              aria-label="पिछली तस्वीर (Previous)"
              onClick={goPrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/55 hover:bg-red-700 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer shadow"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="अगली तस्वीर (Next)"
              onClick={goNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/55 hover:bg-red-700 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer shadow"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-black/50 backdrop-blur-xs px-2.5 py-1 rounded-full">
              {slides.map((slide, idx) => (
                <button
                  key={`${slide.url}-dot-${idx}`}
                  type="button"
                  aria-label={`फ़ोटो ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar mt-2.5 pb-0.5">
          {slides.map((slide, idx) => (
            <button
              key={`${slide.url}-thumb-${idx}`}
              type="button"
              aria-label={`फ़ोटो ${idx + 1} देखें`}
              onClick={() => setActiveIndex(idx)}
              className={`relative w-20 h-12 rounded-lg overflow-hidden flex-shrink-0 border-2 transition cursor-pointer ${
                idx === safeIndex
                  ? "border-red-700 ring-2 ring-red-200 opacity-100"
                  : "border-slate-200 opacity-70 hover:opacity-100"
              }`}
            >
              <img
                src={slide.url}
                alt={slide.alt || `${props.title} ${idx + 1}`}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {resolvedCaption && (
        <figcaption className="text-xs text-slate-500 mt-2 italic">
          {resolvedCaption}
        </figcaption>
      )}
    </figure>
  );
}
