import type { Metadata } from "next";
import { Toaster } from "sonner";
import { env } from "@/lib/env";
import "./globals.css";

const adsenseId = /^ca-pub-\d{10,20}$/.test(env.adsenseClientId.trim())
  ? env.adsenseClientId.trim()
  : "";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: "धमाका 24*7 | मध्य प्रदेश, देश और दुनिया की ताजा खबरें",
    template: "%s | धमाका 24*7",
  },
  description:
    "धमाका 24*7 — मध्य प्रदेश के सभी शहरों (भोपाल, इंदौर, ग्वालियर, जबलपुर, उज्जैन) और देश-दुनिया की ताजा खबरें, विश्लेषण और ब्रेकिंग न्यूज़।",
  ...(adsenseId
    ? {
        other: {
          "google-adsense-account": adsenseId,
        },
      }
    : {}),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi" suppressHydrationWarning className="h-full antialiased">
      {adsenseId ? (
        <head>
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseId}`}
            crossOrigin="anonymous"
          />
        </head>
      ) : null}
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans"
      >
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
