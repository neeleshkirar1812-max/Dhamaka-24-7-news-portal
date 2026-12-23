export interface CategorySeoProfile {
  enName: string;
  enShort: string;
  title: string;
  description: string;
  subtitle: string;
  keywords: string[];
}

const CITY_OR_BEAT_META: Record<string, CategorySeoProfile> = {
  "madhya-pradesh": {
    enName: "Madhya Pradesh News",
    enShort: "MP News Today",
    title: "मध्य प्रदेश न्यूज़ (MP News Today) — एमपी की ताजा खबरें",
    description:
      "MP News in Hindi (मध्य प्रदेश समाचार): भोपाल, इंदौर, ग्वालियर, जबलपुर, उज्जैन, सागर, रीवा और रतलाम की ताजा व सत्यापित खबरें धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Madhya Pradesh News & MP Breaking Updates · हर जिले और शहर की ताजा खबर",
    keywords: [
      "MP News",
      "Madhya Pradesh News",
      "MP News Hindi",
      "MP News Today",
      "मध्य प्रदेश समाचार",
      "मध्य प्रदेश न्यूज़",
      "Dhamaka News",
      "Dhamaka 24*7",
    ],
  },
  bhopal: {
    enName: "Bhopal News",
    enShort: "Bhopal News Today",
    title: "भोपाल न्यूज़ (Bhopal News Today) — भोपाल की ताजा खबरें",
    description:
      "Bhopal News in Hindi (भोपाल न्यूज़): राजधानी भोपाल की ताजा खबरें, शासन-प्रशासन, मेट्रो, अपराध, मौसम व स्थानीय अपडेट पढ़ें धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Bhopal Latest News Hindi · राजधानी भोपाल की हर बड़ी व ताजा अपडेट",
    keywords: [
      "Bhopal News",
      "Bhopal News Today",
      "Bhopal Hindi News",
      "Bhopal Samachar",
      "भोपाल न्यूज़",
      "भोपाल समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  indore: {
    enName: "Indore News",
    enShort: "Indore News Today",
    title: "इंदौर न्यूज़ (Indore News Today) — इंदौर की ताजा खबरें",
    description:
      "Indore News in Hindi (इंदौर न्यूज़): इंदौर शहर की ताजा खबरें, नगर निगम, ट्रैफिक, क्राइम, सराफा, बिजनेस और विकास की हर बड़ी अपडेट धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Indore Latest News Hindi · आर्थिक राजधानी इंदौर की हर ताजा व प्रमुख खबर",
    keywords: [
      "Indore News",
      "Indore News Today",
      "Indore Hindi News",
      "Indore Samachar",
      "इंदौर न्यूज़",
      "इंदौर समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  gwalior: {
    enName: "Gwalior News",
    enShort: "Gwalior News Today",
    title: "ग्वालियर न्यूज़ (Gwalior News Today) — ग्वालियर की ताजा खबरें",
    description:
      "Gwalior News in Hindi (ग्वालियर न्यूज़): ग्वालियर व चंबल संभाग की ताजा खबरें, हाईकोर्ट, अपराध, विकास और स्थानीय समाचार धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Gwalior Chambal News Hindi · ग्वालियर शहर की ताजा खबरें और रिपोर्ट",
    keywords: [
      "Gwalior News",
      "Gwalior News Today",
      "Gwalior Hindi News",
      "ग्वालियर न्यूज़",
      "ग्वालियर समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  jabalpur: {
    enName: "Jabalpur News",
    enShort: "Jabalpur News Today",
    title: "जबलपुर न्यूज़ (Jabalpur News Today) — जबलपुर की ताजा खबरें",
    description:
      "Jabalpur News in Hindi (जबलपुर न्यूज़): जबलपुर व महाकौशल की ताजा खबरें, एमपी हाईकोर्ट फैसले, नगर व क्राइम अपडेट धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Jabalpur Mahakoshal News Hindi · जबलपुर और हाईकोर्ट की ताजा खबरें",
    keywords: [
      "Jabalpur News",
      "Jabalpur News Today",
      "Jabalpur Hindi News",
      "जबलपुर न्यूज़",
      "जबलपुर समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  ujjain: {
    enName: "Ujjain News",
    enShort: "Ujjain News Today",
    title: "उज्जैन न्यूज़ (Ujjain News Today) — महाकाल व उज्जैन की ताजा खबरें",
    description:
      "Ujjain News in Hindi (उज्जैन न्यूज़): श्री महाकालेश्वर मंदिर, सिंहस्थ विकास, उज्जैन संभाग व मालवा की ताजा खबरें धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Ujjain Mahakal News Hindi · धर्मनगरी उज्जैन व संभाग की ताजा अपडेट",
    keywords: [
      "Ujjain News",
      "Ujjain News Today",
      "Ujjain Mahakal News",
      "उज्जैन न्यूज़",
      "उज्जैन समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  sagar: {
    enName: "Sagar News",
    enShort: "Sagar News Today",
    title: "सागर न्यूज़ (Sagar News Today) — सागर व बुंदेलखंड की ताजा खबरें",
    description:
      "Sagar News in Hindi (सागर न्यूज़): सागर जिले और बुंदेलखंड की ताजा खबरें, प्रशासन, पुलिस व विकास अपडेट पढ़ें धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Sagar Bundelkhand News Hindi · सागर संभाग की प्रमुख स्थानीय खबरें",
    keywords: [
      "Sagar News",
      "Sagar MP News",
      "Sagar Hindi News",
      "सागर न्यूज़",
      "सागर समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  rewa: {
    enName: "Rewa News",
    enShort: "Rewa News Today",
    title: "रीवा न्यूज़ (Rewa News Today) — रीवा व विंध्य की ताजा खबरें",
    description:
      "Rewa News in Hindi (रीवा न्यूज़): रीवा, विंध्य क्षेत्र की ताजा खबरें, शिक्षा, पुलिस और विकास समाचार धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Rewa Vindhya News Hindi · रीवा संभाग की ताजा व सत्यापित खबरें",
    keywords: [
      "Rewa News",
      "Rewa MP News",
      "Rewa Hindi News",
      "रीवा न्यूज़",
      "रीवा समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  ratlam: {
    enName: "Ratlam News",
    enShort: "Ratlam News Today",
    title: "रतलाम न्यूज़ (Ratlam News Today) — रतलाम की ताजा खबरें",
    description:
      "Ratlam News in Hindi (रतलाम न्यूज़): रतलाम शहर, कृषि मंडी, रेलवे और मालवा अंचल की ताजा खबरें धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "Ratlam Latest News Hindi · रतलाम जिले की प्रमुख स्थानीय अपडेट",
    keywords: [
      "Ratlam News",
      "Ratlam MP News",
      "Ratlam Hindi News",
      "रतलाम न्यूज़",
      "रतलाम समाचार",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  rahatgaon: {
    enName: "Rahatgaon News",
    enShort: "Rahatgaon Harda News",
    title: "राहतगांव न्यूज़ (Rahatgaon News Today) — हरदा-राहतगांव की ताजा खबरें",
    description:
      "Rahatgaon & Harda News in Hindi (राहतगांव न्यूज़): रहटगांव तहसील, हरदा जिले, खेती-किसानी व स्थानीय घटनाओं की ताजा खबरें धमाका 24*7 पर।",
    subtitle: "Rahatgaon Harda Local News · रहटगांव और हरदा जिले की ताजा अपडेट",
    keywords: [
      "Rahatgaon News",
      "Harda News",
      "राहतगांव न्यूज़",
      "रहटगांव समाचार",
      "हरदा न्यूज़",
      "MP News",
      "Dhamaka 24*7",
    ],
  },
  india: {
    enName: "India National News",
    enShort: "India News Hindi",
    title: "देश समाचार (India National News Hindi) — भारत की ताजा खबरें",
    description:
      "India News in Hindi (देश समाचार): केंद्र सरकार, राष्ट्रीय राजनीति, सुप्रीम कोर्ट, रक्षा व भारत की ताजा खबरें धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "National Breaking News Hindi · भारत की प्रमुख राष्ट्रीय खबरें व विश्लेषण",
    keywords: ["India News", "India News Hindi", "National News India", "देश समाचार", "Dhamaka 24*7"],
  },
  world: {
    enName: "World International News",
    enShort: "World News Hindi",
    title: "विदेश समाचार (World News Hindi) — अंतर्राष्ट्रीय ताजा खबरें",
    description:
      "World News in Hindi (विदेश समाचार): अंतर्राष्ट्रीय कूटनीति, वैश्विक अर्थव्यवस्था व दुनिया की ताजा बड़ी खबरें धमाका 24*7 (Dhamaka News) पर।",
    subtitle: "International Breaking News Hindi · दुनिया भर की ताजा खबरें",
    keywords: ["World News", "International News Hindi", "विदेश समाचार", "Dhamaka 24*7"],
  },
  sports: {
    enName: "Sports Cricket News",
    enShort: "Sports News Hindi",
    title: "खेल समाचार (Sports & Cricket News Hindi) — ताजा मैच अपडेट",
    description:
      "Sports & Cricket News in Hindi (खेल समाचार): टीम इंडिया, आईपीएल, क्रिकेट स्कोर और खेल जगत की ताजा खबरें धमाका 24*7 पर।",
    subtitle: "Cricket & Sports Updates Hindi · खेल जगत की ताजा खबरें और परिणाम",
    keywords: ["Sports News Hindi", "Cricket News Hindi", "खेल समाचार", "क्रिकेट न्यूज़", "Dhamaka 24*7"],
  },
  business: {
    enName: "Business Economy News",
    enShort: "Business News Hindi",
    title: "बिजनेस समाचार (Business & Market News Hindi) — व्यापार व शेयर बाजार",
    description:
      "Business News in Hindi (बिजनेस समाचार): शेयर बाजार, सोना-चांदी, बैंकिंग, आरबीआई और व्यापार जगत की ताजा खबरें धमाका 24*7 पर।",
    subtitle: "Share Market & Economy Hindi · व्यापार, बैंकिंग और बाजार की ताजा अपडेट",
    keywords: ["Business News Hindi", "Share Market News Hindi", "बिजनेस समाचार", "Dhamaka 24*7"],
  },
  entertainment: {
    enName: "Entertainment Bollywood News",
    enShort: "Entertainment News Hindi",
    title: "मनोरंजन समाचार (Bollywood & Entertainment News Hindi)",
    description:
      "Entertainment & Bollywood News in Hindi (मनोरंजन समाचार): नई फिल्में, बॉक्स ऑफिस कलेक्शन, ओटीटी और टीवी की ताजा खबरें धमाका 24*7 पर।",
    subtitle: "Bollywood, Cinema & OTT Hindi · मनोरंजन जगत की ताजा अपडेट",
    keywords: ["Bollywood News Hindi", "Entertainment News Hindi", "मनोरंजन समाचार", "Dhamaka 24*7"],
  },
  technology: {
    enName: "Technology AI Gadgets News",
    enShort: "Tech News Hindi",
    title: "टेक्नोलॉजी न्यूज़ (Tech & AI News Hindi) — मोबाइल, एआई व गैजेट्स",
    description:
      "Technology News in Hindi (टेक्नोलॉजी न्यूज़): स्मार्टफोन लॉन्च, आर्टिफिशियल इंटेलिजेंस (AI), टेलीकॉम व टेक अपडेट धमाका 24*7 पर।",
    subtitle: "Tech, AI & Smartphone Launches Hindi · तकनीक जगत की ताजा खबरें",
    keywords: ["Tech News Hindi", "AI Technology News Hindi", "टेक्नोलॉजी न्यूज़", "Dhamaka 24*7"],
  },
  opinion: {
    enName: "Opinion & Editorial",
    enShort: "Editorial Analysis Hindi",
    title: "विचार और संपादकीय (Opinion & Editorial Analysis Hindi)",
    description:
      "धमाका 24*7 (Dhamaka News) पर प्रमुख सामाजिक, प्रशासनिक और समसामयिक मुद्दों पर संपादकीय विचार व गहन विश्लेषण।",
    subtitle: "Editorial Analysis & Columns · संपादकीय विचार व विशेष लेख",
    keywords: ["Editorial Hindi", "Opinion News Hindi", "संपादकीय", "विचार", "Dhamaka 24*7"],
  },
};

function toTitleCaseSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function getCategorySeoProfile(category: {
  name: string;
  slug: string;
}): CategorySeoProfile {
  const known = CITY_OR_BEAT_META[category.slug];
  if (known) return known;

  const enTitle = toTitleCaseSlug(category.slug) || category.name;
  const enNews = `${enTitle} News`;
  return {
    enName: enNews,
    enShort: `${enNews} Hindi`,
    title: `${category.name} न्यूज़ (${enNews}) — ${category.name} की ताजा खबरें`,
    description: `${enNews} in Hindi (${category.name} न्यूज़): ${category.name} की ताजा खबरें, विश्लेषण और विशेष रिपोर्ट धमाका 24*7 (Dhamaka News) पर पढ़ें।`,
    subtitle: `${enNews} & Local Updates · ${category.name} की ताजा खबरें`,
    keywords: [
      enNews,
      `${enTitle} Hindi News`,
      `${category.name} न्यूज़`,
      `${category.name} समाचार`,
      "Dhamaka News",
      "Dhamaka 24*7",
    ],
  };
}

const HINGLISH_ALIAS_MAP: Record<string, string[]> = {
  indore: ["इंदौर", "indore"],
  bhopal: ["भोपाल", "bhopal"],
  gwalior: ["ग्वालियर", "gwalior"],
  jabalpur: ["जबलपुर", "jabalpur"],
  ujjain: ["उज्जैन", "महाकाल", "ujjain"],
  sagar: ["सागर", "sagar"],
  rewa: ["रीवा", "विंध्य", "rewa"],
  ratlam: ["रतलाम", "ratlam"],
  rahatgaon: ["राहतगांव", "रहटगांव", "हरदा", "rahatgaon"],
  harda: ["हरदा", "राहतगांव", "harda"],
  mp: ["मध्य प्रदेश", "एमपी", "madhya-pradesh"],
  madhya: ["मध्य प्रदेश", "madhya"],
  pradesh: ["प्रदेश", "pradesh"],
  india: ["देश", "भारत", "india"],
  desh: ["देश", "भारत", "india"],
  bharat: ["भारत", "देश", "bharat"],
  world: ["विदेश", "दुनिया", "world"],
  videsh: ["विदेश", "world"],
  sports: ["खेल", "क्रिकेट", "sports"],
  khel: ["खेल", "sports"],
  cricket: ["क्रिकेट", "आईपीएल", "cricket"],
  business: ["बिजनेस", "व्यापार", "बाजार", "business"],
  tech: ["टेक्नोलॉजी", "टेक", "एआई", "technology"],
  technology: ["टेक्नोलॉजी", "एआई", "technology"],
  entertainment: ["मनोरंजन", "बॉलीवुड", "फिल्म", "entertainment"],
  bollywood: ["बॉलीवुड", "फिल्म", "entertainment"],
  weather: ["मौसम", "बारिश", "ठंड", "weather"],
  mausam: ["मौसम", "ठंड", "बारिश"],
  crime: ["क्राइम", "पुलिस", "अपराध", "गिरफ्तार", "crime"],
  court: ["कोर्ट", "हाईकोर्ट", "सुप्रीम कोर्ट", "फैसला", "court"],
  metro: ["मेट्रो", "metro"],
  election: ["चुनाव", "election"],
  chunav: ["चुनाव"],
  cm: ["मुख्यमंत्री", "मोहन यादव", "cm"],
  pm: ["प्रधानमंत्री", "मोदी", "pm"],
  modi: ["मोदी", "प्रधानमंत्री", "modi"],
  yadav: ["मोहन यादव", "यादव", "yadav"],
  dhamaka: ["धमाका", "dhamaka"],
};

const SEARCH_FILLER_WORDS = new Set([
  "news",
  "khabar",
  "khabre",
  "khabrein",
  "samachar",
  "latest",
  "today",
  "live",
  "update",
  "updates",
  "hindi",
  "ताजा",
  "ताज़ा",
  "खबर",
  "खबरें",
  "समाचार",
  "की",
  "के",
  "का",
  "में",
  "से",
  "पर",
]);

/**
 * Splits a search query into token groups with Hinglish->Hindi expansions
 * so queries like "indore news", "bhopal samachar", or "mp court" match Hindi & English fields.
 */
export function expandSearchTokenGroups(query: string): string[][] {
  const cleaned = query
    .trim()
    .replace(/[-_/+]+/g, " ")
    .replace(/\s+/g, " ");
  if (!cleaned) return [];

  const rawTokens = cleaned.split(" ").filter((t) => t.length >= 2);
  const meaningful = rawTokens.filter((t) => !SEARCH_FILLER_WORDS.has(t.toLowerCase()));
  const activeTokens = (meaningful.length > 0 ? meaningful : rawTokens).slice(0, 4);

  return activeTokens.map((token) => {
    const lower = token.toLowerCase();
    const cap = lower.replace(/^[a-z]/, (c) => c.toUpperCase());
    const aliases = HINGLISH_ALIAS_MAP[lower] ?? [];
    return Array.from(new Set([token, lower, cap, ...aliases]));
  });
}
