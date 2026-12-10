import { runAutoNewsCycle } from "./engine";
import { getAutoNewsConfig } from "./topics";

declare global {
  var __dhamakaAutoNewsDaemonStarted: boolean | undefined;
  var __dhamakaLastAutoCheckMs: number | undefined;
}

const CHECK_POLL_MS = 60_000; // check every 1 minute whether intervalMinutes (e.g. 10 min) elapsed
const STARTUP_DELAY_MS = 20_000;

/**
 * Checks whether the configured Auto-News interval (default 10 min) has elapsed
 * and runs a background scan across all active listed cities/regions.
 */
export async function maybeTriggerScheduledAutoNews(
  trigger: "daemon" | "scheduler" = "daemon"
): Promise<boolean> {
  const nowMs = Date.now();
  const lastCheck = globalThis.__dhamakaLastAutoCheckMs ?? 0;
  if (nowMs - lastCheck < 45_000) return false;
  globalThis.__dhamakaLastAutoCheckMs = nowMs;

  try {
    const cfg = await getAutoNewsConfig();
    if (!cfg.enabled) return false;

    const lastMs = cfg.lastRunAt ? new Date(cfg.lastRunAt).getTime() : 0;
    if (nowMs - lastMs >= cfg.intervalMinutes * 60_000) {
      await runAutoNewsCycle({
        maxItems: cfg.maxPerRun,
        trigger,
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Starts a persistent Node.js background timer so Auto-News runs every configured
 * interval (default 10 min) even without incoming traffic.
 */
export function startAutoNewsDaemon(): void {
  if (
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.DISABLE_AUTO_NEWS_DAEMON === "true"
  ) {
    return;
  }

  if (globalThis.__dhamakaAutoNewsDaemonStarted) return;
  globalThis.__dhamakaAutoNewsDaemonStarted = true;

  const startupTimer = setTimeout(() => {
    void maybeTriggerScheduledAutoNews("daemon");
  }, STARTUP_DELAY_MS);
  startupTimer.unref?.();

  const pollTimer = setInterval(() => {
    void maybeTriggerScheduledAutoNews("daemon");
  }, CHECK_POLL_MS);
  pollTimer.unref?.();
}
