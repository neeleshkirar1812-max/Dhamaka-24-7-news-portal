import type { Metadata } from "next";
import { env } from "@/lib/env";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";

export const metadata: Metadata = {
  title: "संपर्क करें (Contact Us)",
  description: "धमाका 24*7 संपादकीय डेस्क, समाचार सुझाव, विज्ञापन और शिकायत निवारण संपर्क विवरण।",
  alternates: { canonical: `${env.siteUrl}/contact` },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <article className="bg-white rounded-xl border border-slate-200 p-6 sm:p-10 space-y-5 shadow-xs">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            संपर्क करें (Contact Us)
          </h1>
          <p className="text-slate-700 leading-relaxed">
            समाचार भेजने, तथ्य सुधार (Correction), कॉपीराइट/DMCA अनुरोध, या विज्ञापन संबंधी जानकारी के लिए हमारे संपादकीय डेस्क से संपर्क करें।
          </p>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-2 text-sm text-slate-800">
            <p><strong>पोर्टल नाम:</strong> धमाका 24*7 (Dhamaka 24*7)</p>
            <p><strong>ईमेल (Editorial & Support):</strong> admin@newsportal.in</p>
            <p><strong>क्षेत्रीय कार्यालय:</strong> भोपाल, मध्य प्रदेश, भारत</p>
            <p><strong>आधिकारिक वेबसाइट:</strong> {env.siteUrl}</p>
          </div>
          <p className="text-xs text-slate-500">
            हम सभी वैध शिकायतों और सुधार अनुरोधों पर 24–48 कार्य घंटों के भीतर कार्रवाई करते हैं।
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
