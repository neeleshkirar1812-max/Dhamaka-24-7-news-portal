export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startAutoNewsDaemon } = await import("./lib/auto-news/daemon");
    startAutoNewsDaemon();
  }
}
