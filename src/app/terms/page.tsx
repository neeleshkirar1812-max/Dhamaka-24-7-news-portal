import type { Metadata } from "next";
import { env } from "@/lib/env";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";

export const metadata: Metadata = {
  title: "नियम और शर्तें (Terms & Conditions)",
  description: "धमाका 24*7 न्यूज़ पोर्टल के उपयोग से संबंधित नियम एवं शर्तें।",
  alternates: { canonical: `${env.siteUrl}/terms` },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <article className="bg-white rounded-xl border border-slate-200 p-6 sm:p-10 space-y-5 shadow-xs">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            नियम और शर्तें (Terms &amp; Conditions)
          </h1>
          <p className="text-slate-700 leading-relaxed">
            <strong>धमाका 24*7</strong> ({env.siteUrl}) का उपयोग करने पर आप निम्नलिखित शर्तों को स्वीकार करते हैं। यदि आप इन शर्तों से सहमत नहीं हैं, तो कृपया वेबसाइट का उपयोग न करें।
          </p>
          <h2 className="text-lg font-bold text-slate-900 pt-2">सामग्री और कॉपीराइट (Content &amp; Intellectual Property)</h2>
          <p className="text-slate-700 leading-relaxed">
            इस पोर्टल पर प्रकाशित लेख, शीर्षक और संपादकीय प्रस्तुति सूचना एवं समाचार उद्देश्य से हैं। बिना पूर्व अनुमति या उचित स्रोत श्रेय के सामग्री की अनधिकृत नकल या वाणिज्यिक पुनर्वितरण निषिद्ध है।
          </p>
          <h2 className="text-lg font-bold text-slate-900 pt-2">बाहरी लिंक और विज्ञापन</h2>
          <p className="text-slate-700 leading-relaxed">
            हमारी वेबसाइट पर संदर्भ स्रोतों के बाहरी लिंक या तृतीय-पक्ष विज्ञापन हो सकते हैं। किसी भी बाहरी वेबसाइट की सामग्री या गोपनीयता नीति के लिए धमाका 24*7 उत्तरदायी नहीं है।
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
