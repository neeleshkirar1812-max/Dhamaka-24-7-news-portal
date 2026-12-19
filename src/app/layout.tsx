import type { Metadata } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import { Toaster } from "sonner";
import { env } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-devanagari",
  display: "swap",
});

const adsenseId = /^ca-pub-\d{10,20}$/.test(env.adsenseClientId.trim())
  ? env.adsenseClientId.trim()
  : "";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: "धमाका 24*7 न्यूज़ (Dhamaka News) | मध्य प्रदेश, देश और दुनिया की ताजा खबरें",
    template: "%s | धमाका 24*7 (Dhamaka News)",
  },
  description:
    "Dhamaka News (धमाका 24*7) — मध्य प्रदेश के सभी शहरों (भोपाल, इंदौर, ग्वालियर, जबलपुर, उज्जैन, रहटगांव) और देश-दुनिया की ताजा हिंदी खबरें, विश्लेषण और ब्रेकिंग न्यूज़।",
  keywords: [
    "Dhamaka News",
    "Dhamaka 24x7 News",
    "Dhamaka 24*7",
    "धमाका 24*7",
    "धमाका न्यूज़",
    "मध्य प्रदेश समाचार",
    "MP News Hindi",
    "भोपाल न्यूज़",
    "इंदौर न्यूज़",
    "ताजा खबरें",
    "Hindi News",
    "Breaking News India",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "hi_IN",
    url: env.siteUrl,
    siteName: "धमाका 24*7 (Dhamaka News)",
    title: "धमाका 24*7 न्यूज़ (Dhamaka News) | मध्य प्रदेश, देश और दुनिया की ताजा खबरें",
    description:
      "Dhamaka News — मध्य प्रदेश के सभी प्रमुख शहरों और देश-दुनिया की ताजा खबरें, तथ्य-जांच और ब्रेकिंग न्यूज़।",
  },
  twitter: {
    card: "summary_large_image",
    title: "धमाका 24*7 न्यूज़ (Dhamaka News) | मध्य प्रदेश, देश और दुनिया की ताजा खबरें",
    description:
      "Dhamaka News — मध्य प्रदेश के सभी प्रमुख शहरों और देश-दुनिया की ताजा खबरें, तथ्य-जांच और ब्रेकिंग न्यूज़।",
  },
  alternates: {
    types: {
      "application/rss+xml": `${env.siteUrl}/rss.xml`,
    },
  },
  ...(env.googleSiteVerification
    ? {
        verification: {
          google: env.googleSiteVerification.trim(),
        },
      }
    : {}),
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
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsMediaOrganization",
        "@id": `${env.siteUrl}/#organization`,
        name: "धमाका 24*7",
        alternateName: ["Dhamaka News", "Dhamaka 24x7", "Dhamaka 24x7 News"],
        url: env.siteUrl,
        inLanguage: "hi",
        areaServed: "IN",
      },
      {
        "@type": "WebSite",
        "@id": `${env.siteUrl}/#website`,
        url: env.siteUrl,
        name: "धमाका 24*7 (Dhamaka News)",
        alternateName: "Dhamaka News",
        inLanguage: "hi",
        publisher: { "@id": `${env.siteUrl}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${env.siteUrl}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html
      lang="hi"
      suppressHydrationWarning
      className={`${inter.variable} ${notoDevanagari.variable} h-full antialiased`}
    >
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
