# योजनासेतु (YojanaSetu) — 1-Time Cloud Setup Guide (PC बंद हो तब भी Daily Auto-Update चलेगा!)

वेबसाइट का पूरा डिज़ाइन, हिंदी योजनाएं, सभी 28 राज्य + 8 UT, SEO और Daily Updater कोड तैयार है।
अब इसे **24×7 लाइव** करने और **बिना PC चालू रखे रोज़ ऑटो-अपडेट** चलाने के लिए बस **एक बार** ये 3 आसान स्टेप्स करें:

---

## Step 1: GitHub पर Repository बनाकर Code अपलोड करें (Free)
1. GitHub (`https://github.com`) पर अपने अकाउंट (`basantibai270-coder`) से **New Repository** बनाएं (नाम रखें: `yojana-setu`)।
2. इस प्रोजेक्ट फ़ोल्डर में टर्मिनल खोलें और कोड पुश करें:
   ```bash
   git init
   git add .
   git commit -m "Initial YojanaSetu portal"
   git branch -M main
   git remote add origin https://github.com/basantibai270-coder/yojana-setu.git
   git push -u origin main
   ```

---

## Step 2: Free Gemini API Key जोड़ें (ताकि रोज़ नई योजनाएं आसान हिंदी में लिखें)
1. Google AI Studio (`https://aistudio.google.com/apikey`) पर जाएं और मुफ्त **API Key** बनाएं।
2. अपने GitHub Repo में जाएं: **Settings → Secrets and variables → Actions → New repository secret**
   - **Name:** `GEMINI_API_KEY`
   - **Secret:** अपनी Gemini API Key पेस्ट करके **Add secret** करें।
*(नोट: यदि आप बिना API Key के चलाना चाहें, तो भी वेबसाइट व PIB अपडेट्स बिना रुके काम करेंगे!)*

---

## Step 3: Cloudflare Pages पर Free Live Hosting + Auto-Deploy जोड़ें (AdSense-Allowed!)
1. Cloudflare (`https://dash.cloudflare.com`) पर Free अकाउंट से लॉगिन करें।
2. साइड मेनू में **Workers & Pages → Create → Pages → Connect to Git** चुनें।
3. अपनी `yojana-setu` GitHub रिपॉजिटरी चुनें और ये सेटिंग डालें:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Environment variables (Optional):**
     - `SITE_URL` = आपकी वेबसाइट का URL (जैसे `https://yojanasetu.pages.dev` या आपका custom domain)
     - `PUBLIC_ADSENSE_CLIENT` = अपना AdSense `ca-pub-...` (जब AdSense मिल जाए)
4. **Save and Deploy** दबाएं!

---

## इसके बाद क्या होगा? (100% Automatic!)
- हर दिन सुबह **6:00 AM IST** और शाम **6:00 PM IST** पर GitHub Actions अपने आप क्लाउड में चलेगा (भले ही आपका PC बंद हो)।
- यह `pib.gov.in` से ताज़ा योजना खबरें लाकर, जांचकर, हिंदी गाइड बनाकर GitHub में सेव करेगा।
- जैसे ही डेटा सेव होगा, **Cloudflare Pages** कुछ ही सेकंड में लाइव वेबसाइट को अपने आप अपडेट कर देगा!

---

## Custom Domain & Google AdSense कैसे जोड़ें?
1. सस्ता `.in` या `.com` डोमेन खरीदने के बाद Cloudflare Pages → **Custom domains** में जोड़ें और `astro.config.mjs` / Cloudflare में `SITE_URL` व `public/robots.txt` अपडेट कर दें।
2. AdSense अप्रूव होने पर `public/ads.txt` में अपना Publisher ID डालें और Cloudflare Environment Variables में `PUBLIC_ADSENSE_CLIENT` सेट करें — सभी Ad Slots अपने आप सक्रिय हो जाएंगे।
