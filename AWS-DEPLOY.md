# Amazon AWS Deployment Guide — धमाका 24*7 न्यूज़ पोर्टल

यह पोर्टल अब **AWS App Runner** ([apprunner.yaml](apprunner.yaml)) और **Docker / EC2** ([Dockerfile](Dockerfile)) दोनों के लिए तैयार है। चूँकि इसमें **हर 10 मिनट में चलने वाला इन-बिल्ट बैकग्राउंड Auto-News Daemon (`src/instrumentation.ts`)** है, इसलिए App Runner (या EC2) पर कंटेनर लगातार चालू रहता है और Render Free की तरह 15 मिनट में स्लीप नहीं होता।

---

## महत्वपूर्ण बात: AWS Free Tier (6-Month Plan) और बिलिंग
- नए AWS अकाउंट में मिलने वाला **6-Month Free Plan ($100–$200 Promotional Credits)**:
  - अगर आपका अकाउंट केवल **"Free Plan"** (locked trial mode) पर है, तो कुछ पेड मैनेज्ड सर्विसेज़ जैसे **App Runner** चलाने के लिए अकाउंट को **Paid Plan** पर स्विच करना पड़ सकता है (हालाँकि चार्ज पहले आपके **$100–$200 Free Credits** से ही कटता है; फिर भी **AWS Billing -> Budgets** में $5-$10 का अलर्ट ज़रूर लगा लें)।
  - अगर आप बिना Paid Plan ऑन किए 100% Free Tier दायरे में रहना चाहते हैं, तो नीचे दिया **EC2 (`t3.micro`/`t2.micro`) + RDS PostgreSQL (`db.t3.micro`/`db.t4g.micro`)** विकल्प चुनें।

---

## तरीका 1 (सबसे आसान): AWS App Runner से GitHub Auto-Deploy

### Step 1: PostgreSQL डेटाबेस तैयार करें
- **विकल्प A (Amazon RDS Free Tier):** AWS Console → **RDS → Create database → PostgreSQL** (`Free tier` / `db.t3.micro` या `db.t4g.micro`)। अगर Public Access ऑन रखें (या App Runner VPC Connector जोड़ें), तो Connection URL मिलेगा:
  `postgresql://USER:PASSWORD@HOST:5432/dhamaka24x7?sslmode=require`
- **विकल्प B (या Neon / मौजूदा Render Postgres URL):** किसी बाहरी Serverless Postgres (जैसे Neon Free Tier) का `DATABASE_URL` भी सीधे उपयोग कर सकते हैं (VPC की झंझट नहीं रहती)।

### Step 2: AWS App Runner Service बनाएँ
1. AWS Console → **AWS App Runner** → **Create service** खोलें।
2. **Source type:** **Source code repository** चुनें → **Add new** दबाकर GitHub से लॉगिन करें।
3. **Repository:** `neeleshkirar1812-max/Dhamaka-24-7-news-portal` | **Branch:** `main` | **Deployment trigger:** Automatic।
4. **Configure build:** **Use a configuration file** चुनें (यह अपने आप रिपॉजिटरी की `apprunner.yaml` फ़ाइल उठा लेगा — Runtime `Node.js 22`, Port `3000`)।
5. **Configure service → Environment variables** में ये Variables डालें:
   - `DATABASE_URL` = आपका PostgreSQL कनेक्शन स्ट्रिंग (`postgresql://...`)
   - `NEXTAUTH_SECRET` = कोई भी 32+ अक्षरों की रैंडम स्ट्रिंग
   - `NEXTAUTH_URL` = पहले `https://placeholder.awsapprunner.com` डालें, सर्विस बनने के बाद मिलने वाला असली App Runner URL डालकर सेव करें
   - `NEXT_PUBLIC_SITE_URL` = वही असली App Runner URL (`https://xxxx.region.awsapprunner.com`)
   - `ADMIN_EMAIL` = `admin@newsportal.in`
   - `ADMIN_PASSWORD_HASH` = मजबूत एडमिन पासवर्ड का bcrypt hash (`node -e "console.log(require('bcryptjs').hashSync('YourStrongPass', 10))"`)
   - `GEMINI_API_KEY` = आपकी Google Gemini API Key
   - `STORAGE_PROVIDER` = `cloudinary`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` = आपकी Cloudinary डिटेल्स
   - `CRON_SECRET` = कोई मजबूत रैंडम की
   - *(वैकल्पिक)* `ADSENSE_CLIENT_ID` = आपका Google AdSense ID (`ca-pub-...`)
6. **Health check:** Protocol **HTTP** (या TCP) और Port `3000` चुनें → **Create & deploy** दबाएँ।
   *(टिप: पहली बार डिप्लॉय होने के बाद मिलने वाला `https://....awsapprunner.com` URL कॉपी करके `NEXTAUTH_URL` व `NEXT_PUBLIC_SITE_URL` में अपडेट करना न भूलें!)*

---

## तरीका 2: AWS EC2 (`t3.micro` Ubuntu Free Tier) + Docker
अगर आप सीधे EC2 Ubuntu Free Tier VM पर डिप्लॉय करें:
```bash
git clone https://github.com/neeleshkirar1812-max/Dhamaka-24-7-news-portal.git
cd Dhamaka-24-7-news-portal
# .env फ़ाइल बनाएँ (DATABASE_URL, NEXTAUTH_*, GEMINI_API_KEY, CLOUDINARY_*, CRON_SECRET)
docker build -t dhamaka-news .
docker run -d --name dhamaka-news --restart unless-stopped -p 80:3000 --env-file .env dhamaka-news
```
(कस्टम डोमेन व HTTPS के लिए Nginx + Certbot लगाएँ, या App Runner इस्तेमाल करने पर HTTPS SSL अपने आप मिलता है।)
