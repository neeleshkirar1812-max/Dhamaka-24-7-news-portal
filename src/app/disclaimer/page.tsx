import type { Metadata } from "next";
import { env } from "@/lib/env";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";

export const metadata: Metadata = {
  title: "अस्वीकरण (Disclaimer)",
  description: "धमाका 24*7 समाचार सामग्री अस्वीकरण और संपादकीय सूचना।",
  alternates: { canonical: `${env.siteUrl}/disclaimer` },
};

export default function DisclaimerPage() {
    return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <article className="bg-white rounded-xl border border-slate-200 p-6 sm:p-10 space-y-5 shadow-xs">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            अस्वीकरण (Disclaimer)
          </h1>
          <p className="text-slate-700 leading-relaxed">
            <strong>धमाका 24*7</strong> पर प्रकाशित सभी समाचार और जानकारी सामान्य सूचना और जन-जागरूकता के उद्देश्य से सद्भावपूर्वक प्रकाशित की जाती है। यद्यपि हम प्रत्येक खबर के सत्यापन और सटीकता का पूरा प्रयास करते हैं, तथापि हम किसी भी सरकारी योजना, बाजार दर या तात्कालिक घटना से संबंधित जानकारी की पूर्णता की गारंटी नहीं देते; पाठक किसी भी वित्तीय या कानूनी निर्णय से पहले आधिकारिक सूचना अवश्य जांचें।
          </p>
          <p className="text-slate-700 leading-relaxed">
            किसी भी तथ्यात्मक सुधार या स्रोत संबंधी शिकायत के लिए कृपया <strong>admin@newsportal.in</strong> पर संपर्क करें।
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
