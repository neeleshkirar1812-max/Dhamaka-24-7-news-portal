"use client";

import { useEffect, useRef, useState } from "react";

interface AdItem {
  id: string;
  title: string;
  imageUrl: string;
  targetUrl: string;
}

interface AdSlotClientProps {
  placementId: string;
  placementKey: string;
  type: "ADSENSE" | "CUSTOM";
  adCode?: string | null;
  adsenseClientId?: string;
  ads: AdItem[];
}

interface ParsedAdSenseUnit {
  adClient: string;
  adSlot: string;
  adFormat?: string;
  adLayout?: string;
  adLayoutKey?: string;
  fullWidthResponsive?: string;
}

function extractAttr(html: string, name: string): string | undefined {
  const m = html.match(new RegExp(`${name}=["']([^"']+)["']`, "i"));
  return m?.[1]?.trim();
}

function parseAdSenseSnippet(
  raw: string | null | undefined,
  fallbackClient?: string
): ParsedAdSenseUnit | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;

  const cleanClient = /^ca-pub-\d{10,20}$/.test((fallbackClient ?? "").trim())
    ? fallbackClient!.trim()
    : "";

  // Case 1: Admin entered just a numeric AdSense Ad Unit Slot ID
  if (/^\d{6,20}$/.test(trimmed) && cleanClient) {
    return {
      adClient: cleanClient,
      adSlot: trimmed,
      adFormat: "auto",
      fullWidthResponsive: "true",
    };
  }

  // Case 2: Full AdSense HTML snippet containing <ins class="adsbygoogle" ...>
  if (/adsbygoogle/i.test(trimmed) && /<ins\b/i.test(trimmed)) {
    const adClient = extractAttr(trimmed, "data-ad-client") || cleanClient;
    const adSlot = extractAttr(trimmed, "data-ad-slot") || "";
    if (!adClient || !adSlot) return null;
    return {
      adClient,
      adSlot,
      adFormat: extractAttr(trimmed, "data-ad-format") || "auto",
      adLayout: extractAttr(trimmed, "data-ad-layout"),
      adLayoutKey: extractAttr(trimmed, "data-ad-layout-key"),
      fullWidthResponsive: extractAttr(trimmed, "data-full-width-responsive") || "true",
    };
  }

  return null;
}

const SLOT_CONTAINER_CLASS: Record<string, string> = {
  "header-leaderboard": "w-full",
  "sidebar-top": "min-h-[80px] w-full",
  "sidebar-sticky": "min-h-[80px] w-full",
  "in-article-2": "min-h-[60px] w-full",
  "in-article-5": "min-h-[60px] w-full",
  "list-between": "min-h-[50px] w-full",
  "footer-mobile": "min-h-[48px] w-full max-w-[440px] px-2",
};

const SLOT_IMG_CLASS: Record<string, string> = {
  "header-leaderboard":
    "w-auto max-w-full h-auto max-h-[76px] sm:max-h-[84px] lg:max-h-[92px] xl:max-h-[104px] object-contain",
  "sidebar-top": "w-full h-auto max-h-[320px] object-contain",
  "sidebar-sticky": "w-full h-auto max-h-[640px] object-contain",
  "in-article-2": "w-full h-auto max-h-[180px] object-contain",
  "in-article-5": "w-full h-auto max-h-[180px] object-contain",
  "list-between": "w-full h-auto max-h-[160px] object-contain",
  "footer-mobile": "w-full h-auto max-h-[72px] object-contain",
};

const ROTATION_INTERVAL_MS = 6000;

export function AdSlotClient({
  placementId,
  placementKey,
  type,
  adCode,
  adsenseClientId,
  ads,
}: AdSlotClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const adsenseWrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [adStatus, setAdStatus] = useState<"pending" | "filled" | "unfilled">("pending");
  const [paused, setPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const trackedIdsRef = useRef<Set<string>>(new Set());

  const currentAd = ads.length > 0 ? ads[activeIndex % ads.length] : null;
  const parsedAdSense = type === "ADSENSE" ? parseAdSenseSnippet(adCode, adsenseClientId) : null;
  const isMobileFooter = placementKey === "footer-mobile";

  // Observe container entering viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "150px", threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Track impression once per ad ID when visible
  useEffect(() => {
    if (!visible) return;
    const trackKey = type === "CUSTOM" ? currentAd?.id ?? "none" : "adsense";
    if (trackKey === "none" || trackedIdsRef.current.has(trackKey)) return;

    trackedIdsRef.current.add(trackKey);
    fetch("/api/public/ads/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        placementId,
        adId: type === "CUSTOM" ? currentAd?.id ?? null : null,
        event: "impression",
      }),
      keepalive: true,
    }).catch(() => {});
  }, [visible, type, placementId, currentAd?.id]);

  // Initialize AdSense <ins> slot once mounted in the DOM and collapse cleanly if unfilled
  useEffect(() => {
    if (type !== "ADSENSE" || !parsedAdSense) return;
    const ins = adsenseWrapRef.current?.querySelector("ins.adsbygoogle") as HTMLElement | null;
    if (!ins) return;

    const syncStatus = () => {
      const status = ins.getAttribute("data-ad-status");
      if (status === "unfilled") {
        setAdStatus("unfilled");
      } else if (status === "filled") {
        setAdStatus("filled");
      }
    };

    syncStatus();
    const mo = new MutationObserver(syncStatus);
    mo.observe(ins, {
      attributes: true,
      attributeFilter: ["data-ad-status", "data-adsbygoogle-status"],
    });

    const isSlotVisible = () =>
      ins.offsetParent !== null && ins.getBoundingClientRect().width > 0;

    if (
      !ins.getAttribute("data-adsbygoogle-status") &&
      ins.dataset.adsPushed !== "1" &&
      isSlotVisible()
    ) {
      ins.dataset.adsPushed = "1";
      try {
        const w = window as unknown as { adsbygoogle?: unknown[] };
        w.adsbygoogle = w.adsbygoogle || [];
        w.adsbygoogle.push({});
      } catch {
        // AdSense script blocked or not yet loaded
      }
    }

    return () => mo.disconnect();
  }, [type, parsedAdSense]);

  // Auto-rotate multiple active ads on the same placement
  useEffect(() => {
    if (!visible || type !== "CUSTOM" || ads.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ads.length);
    }, ROTATION_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [visible, type, ads.length, paused]);

  function handleClick() {
    fetch("/api/public/ads/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        placementId,
        adId: currentAd?.id ?? null,
        event: "click",
      }),
      keepalive: true,
    }).catch(() => {});
  }

  const isCollapsed = type === "ADSENSE" && adStatus === "unfilled";
  const sizeClass =
    type === "ADSENSE"
      ? isMobileFooter
        ? "w-full max-w-[360px] px-2"
        : "w-full"
      : SLOT_CONTAINER_CLASS[placementKey] ?? "min-h-[90px] w-full";
  const imgSizeClass = SLOT_IMG_CLASS[placementKey] ?? "max-h-[140px] w-auto max-w-full object-contain";

  return (
    <div
      ref={containerRef}
      data-ad-collapsed={isCollapsed ? "true" : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`w-full min-w-0 flex flex-col items-stretch justify-center ${
        isCollapsed ? "hidden" : ""
      } ${sizeClass}`}
    >
      {visible && type === "CUSTOM" && currentAd && (
        <div className="w-full text-center">
          <a
            href={/^https?:\/\//i.test(currentAd.targetUrl) ? currentAd.targetUrl : "#"}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={handleClick}
            className="block w-full text-center group"
          >
            <span className="block text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">
              Advertisement
            </span>
            <img
              src={currentAd.imageUrl}
              alt={currentAd.title}
              loading={placementKey === "header-leaderboard" ? "eager" : "lazy"}
              className={`mx-auto rounded border border-slate-200 ${imgSizeClass}`}
            />
          </a>
          {ads.length > 1 && (
            <div className="flex items-center justify-center gap-1 mt-1">
              {ads.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Show ad ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex % ads.length
                      ? "w-4 bg-red-700"
                      : "w-1.5 bg-slate-300 hover:bg-slate-400"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {type === "ADSENSE" && parsedAdSense && (
        <div
          ref={adsenseWrapRef}
          className={`w-full min-w-0 text-center overflow-hidden ${
            isMobileFooter ? "max-h-[70px] flex flex-col items-center" : ""
          }`}
        >
          <span
            className={`block text-[9px] uppercase tracking-wider text-slate-400 mb-0.5 ${
              adStatus === "filled" ? "" : "sr-only"
            }`}
          >
            Advertisement
          </span>
          <ins
            key={`${placementKey}-${parsedAdSense.adSlot}`}
            className="adsbygoogle"
            style={
              isMobileFooter
                ? { display: "inline-block", width: "320px", height: "50px", maxWidth: "100%" }
                : { display: "block", width: "100%" }
            }
            data-ad-client={parsedAdSense.adClient}
            data-ad-slot={parsedAdSense.adSlot}
            {...(!isMobileFooter
              ? {
                  "data-ad-format": parsedAdSense.adFormat || "auto",
                  "data-full-width-responsive": parsedAdSense.fullWidthResponsive || "true",
                }
              : {
                  "data-full-width-responsive": "false",
                })}
            {...(parsedAdSense.adLayout ? { "data-ad-layout": parsedAdSense.adLayout } : {})}
            {...(parsedAdSense.adLayoutKey ? { "data-ad-layout-key": parsedAdSense.adLayoutKey } : {})}
          />
        </div>
      )}

      {type === "ADSENSE" && !parsedAdSense && adCode && (
        <div
          className="w-full min-w-0 text-center"
          dangerouslySetInnerHTML={{ __html: adCode }}
        />
      )}
    </div>
  );
}
