import type { Metadata } from "next";
import { env } from "@/lib/env";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";

export const metadata: Metadata = {
  title: "हमारे बारे में (About Us)",
  description: "धमाका 24*7 — संपादकीय नीति, तथ्य-जांच मानक और समाचार मिशन।",
  alternates: { canonical: `${env.siteUrl}/about` },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <article className="bg-white rounded-xl border border-slate-200 p-6 sm:p-10 space-y-5 shadow-xs">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            हमारे बारे में — धमाका 24*7 (About Us)
          </h1>
          <p className="text-slate-700 leading-relaxed">
            <strong>धमाका 24*7</strong> एक डिजिटल हिंदी न्यूज़ पोर्टल है, जिसका उद्देश्य मध्य प्रदेश के हर प्रमुख शहर (भोपाल, इंदौर, ग्वालियर, जबलपुर, उज्जैन, सागर, रीवा, रतलाम, रहटगांव) सहित देश और दुनिया की विश्वसनीय, सटीक और तेज़ खबरें पाठकों तक पहुँचाना है।
          </p>
          <h2 className="text-lg font-bold text-slate-900 pt-2">संपादकीय नीति और तथ्य-जांच (Editorial & Fact-Check Policy)</h2>
          <p className="text-slate-700 leading-relaxed">
            हमारी संपादकीय टीम प्रकाशित होने वाले प्रत्येक समाचार की प्रामाणिकता, प्रमुख सरकारी सूचनाओं और मल्टी-सोर्स पुष्टि का ध्यान रखती है। किसी भी संदिग्ध या अपुष्ट सूचना को बिना सत्यापन के प्रकाशित नहीं किया जाता और त्रुटि पाए जाने पर तुरंत सुधार किया जाता है।
          </p>
          <h2 className="text-lg font-bold text-slate-900 pt-2">प्रमुख कवरेज क्षेत्र</h2>
          <ul className="list-disc pl-6 text-slate-700 space-y-1">
            <li>मध्य प्रदेश एवं स्थानीय शहर समाचार</li>
            <li>राष्ट्रीय, अंतर्राष्ट्रीय, खेल, बिजनेस और टेक्नोलॉजी अपडेट</li>
            <li>जनहित योजनाएँ, रोजगार, शिक्षा और मौसम अलर्ट</li>
          </ul>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
