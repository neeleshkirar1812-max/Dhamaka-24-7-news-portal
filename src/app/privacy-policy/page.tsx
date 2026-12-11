import type { Metadata } from "next";
import { env } from "@/lib/env";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";

export const metadata: Metadata = {
  title: "गोपनीयता नीति (Privacy Policy)",
  description: "धमाका 24*7 गोपनीयता नीति, कुकीज़ और Google AdSense विज्ञापन डेटा उपयोग विवरण।",
  alternates: { canonical: `${env.siteUrl}/privacy-policy` },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <article className="bg-white rounded-xl border border-slate-200 p-6 sm:p-10 space-y-5 shadow-xs">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            गोपनीयता नीति (Privacy Policy)
          </h1>
          <p className="text-slate-700 leading-relaxed">
            <strong>धमाका 24*7</strong> ({env.siteUrl}) पर हमारे पाठकों की गोपनीयता हमारे लिए अत्यंत महत्वपूर्ण है। यह गोपनीयता नीति बताती है कि हम किस प्रकार की जानकारी एकत्र करते हैं और उसका उपयोग कैसे किया जाता है।
          </p>
          <h2 className="text-lg font-bold text-slate-900 pt-2">लॉग फ़ाइलें और कुकीज़ (Log Files & Cookies)</h2>
          <p className="text-slate-700 leading-relaxed">
            अन्य वेबसाइटों की तरह हम भी मानक सर्वर लॉग फ़ाइलों (IP पता, ब्राउज़र प्रकार, समय और देखे गए पृष्ठ) तथा वेबसाइट के प्रदर्शन व सुरक्षा के लिए आवश्यक कुकीज़ का उपयोग करते हैं।
          </p>
          <h2 className="text-lg font-bold text-slate-900 pt-2">Google AdSense एवं तृतीय-पक्ष विज्ञापन (Third-Party Advertising)</h2>
          <p className="text-slate-700 leading-relaxed">
            हमारी वेबसाइट पर विज्ञापन दिखाने के लिए Google (AdSense) तृतीय-पक्ष विक्रेता के रूप में कुकीज़ (DoubleClick / DART Cookie) का उपयोग करता है, ताकि पाठकों को उनकी इस वेबसाइट और इंटरनेट पर अन्य साइटों की विज़िट के आधार पर प्रासंगिक विज्ञापन दिखाए जा सकें। उपयोगकर्ता Google Ad Settings (https://adssettings.google.com) पर जाकर व्यक्तिगत विज्ञापनों (Personalized Advertising) से ऑप्ट-आउट कर सकते हैं।
          </p>
          <h2 className="text-lg font-bold text-slate-900 pt-2">संपर्क और सहमति (Consent & Contact)</h2>
          <p className="text-slate-700 leading-relaxed">
            हमारी वेबसाइट का उपयोग करके आप हमारी गोपनीयता नीति से सहमत होते हैं। किसी भी प्रश्न के लिए <strong>admin@newsportal.in</strong> पर ईमेल करें।
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
