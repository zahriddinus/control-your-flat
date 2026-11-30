// Reklama va tashriflar tahlili.
//
// 1) UTM: reklama havolasidagi ?utm_source=instagram&utm_campaign=... birinchi tashrifda eslab
//    qolinadi va ro'yxatdan o'tishda hisob metama'lumotiga yoziladi (/admin panel shuni sanaydi).
// 2) Google Analytics: Netlify'da REACT_APP_GA_ID (masalan G-XXXXXXX) berilsa, faqat production'da
//    yuklanadi. Sahifa almashganda page_view, muhim amallarda hodisa yuboriladi.

const UTM_KEY = "cyf-utm";
const UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign"];

// Birinchi tashrif muhim: keyinroq oddiy kirish reklama manbasini o'chirib yubormasin
export const captureUtm = () => {
  try {
    if (window.localStorage.getItem(UTM_KEY)) return;

    const params = new URLSearchParams(window.location.search);
    const utm = Object.fromEntries(
      UTM_FIELDS.map((field) => [field, params.get(field)?.slice(0, 60)]).filter(
        ([, value]) => value
      )
    );

    if (Object.keys(utm).length) window.localStorage.setItem(UTM_KEY, JSON.stringify(utm));
  } catch {
    // Xotira yopiq bo'lsa, manba "direct" bo'lib hisoblanadi
  }
};

export const getUtm = () => {
  try {
    return JSON.parse(window.localStorage.getItem(UTM_KEY)) ?? {};
  } catch {
    return {};
  }
};

const GA_ID = process.env.REACT_APP_GA_ID;
const enabled = process.env.NODE_ENV === "production" && /^G-[A-Z0-9]+$/.test(GA_ID ?? "");

export const initAnalytics = () => {
  if (!enabled || window.gtag) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };

  window.gtag("js", new Date());
  // Sahifa ko'rishlarini o'zimiz yuboramiz (SPA: manzil sahifani qayta yuklamasdan o'zgaradi)
  window.gtag("config", GA_ID, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
};

export const trackPage = (path) => {
  if (!enabled || !window.gtag) return;

  window.gtag("event", "page_view", { page_path: path, page_location: window.location.href });
};

// Muhim amallar: sign_up, create_flat, join_flat - reklamaning samarasini o'lchash uchun
export const trackEvent = (name, params = {}) => {
  if (!enabled || !window.gtag) return;

  window.gtag("event", name, params);
};
