import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// English and Bangla strings. Add keys here; t(key, { n: 3 }) fills {n}.
const DICT = {
  en: {
    "app.tagline": "Citizen flood safety",
    "nav.dashboard": "Dashboard", "nav.map": "Live map", "nav.reports": "Reports",
    "nav.routes": "Safe routes", "nav.alerts": "Alerts", "nav.shelters": "Shelters",
    "live": "Live", "prefs.lowdata": "Low data mode", "prefs.lang": "Switch language",
    "band.headline": "{n} active reports", "band.none": "No active flood reports",
    "band.sub": "Updated {time}", "band.verified": "{p}% confirmed by other users",
    "map.title": "Flood map",
    "sev.clear": "Clear", "sev.watch": "Watch", "sev.high": "High", "sev.critical": "Critical",
    "rel.high": "Well confirmed", "rel.medium": "Partly confirmed", "rel.low": "Unconfirmed",
    "tab.active": "Active", "tab.resolved": "Resolved", "tab.expired": "Expired",
    "tbl.title": "Reports", "tbl.location": "Location", "tbl.severity": "Severity", "tbl.depth": "Depth",
    "tbl.reliability": "Reliability", "tbl.reported": "Reported", "tbl.empty": "No reports in this tab.",
    "act.confirm": "Confirm", "act.focus": "Show on map", "act.route": "Find safe route",
    "act.resolve": "Mark as resolved", "act.report": "Report flooding", "act.more": "More actions",
    "route.title": "Safe route", "route.safest": "Safest route", "route.fastest": "Fastest route",
    "route.dry": "Stays out of flooded areas", "route.crosses": "Crosses {n} flooded areas",
    "route.empty": "Choose a start and a destination on the map to compare routes.",
    "route.clear": "Clear route", "route.vehicles": "Can you get through?",
    "route.maxdepth": "Deepest water on the safest route: {cm} cm",
    "route.min": "{n} min", "route.km": "{n} km",
    "veh.walking": "On foot", "veh.rickshaw": "Rickshaw", "veh.car": "Car",
    "vs.ok": "Passable", "vs.risky": "Risky", "vs.blocked": "Not passable",
    "alert.title": "Needs attention", "alert.none": "No high or critical reports right now.",
    "alert.new": "New critical report",
    "rep.title": "Report flooding", "rep.desc": "Tell others how deep the water is. Reports expire automatically.",
    "rep.name": "Road or area name", "rep.depth": "Water depth (cm)", "rep.notes": "Notes (optional)",
    "rep.submit": "Send report", "rep.cancel": "Cancel", "rep.sent": "Report sent",
    "rep.pick": "Tap the map first to set the location.",
    "rep.err.name": "Enter at least 3 characters.", "rep.err.depth": "Enter a depth between 0 and 300 cm.",
  },
  bn: {
    "app.tagline": "নাগরিকদের বন্যা-নিরাপত্তা",
    "nav.dashboard": "ড্যাশবোর্ড", "nav.map": "লাইভ ম্যাপ", "nav.reports": "রিপোর্ট",
    "nav.routes": "নিরাপদ রুট", "nav.alerts": "সতর্কতা", "nav.shelters": "আশ্রয়কেন্দ্র",
    "live": "লাইভ", "prefs.lowdata": "কম ডেটা মোড", "prefs.lang": "ভাষা বদলান",
    "band.headline": "{n}টি সক্রিয় রিপোর্ট", "band.none": "কোনো সক্রিয় জলাবদ্ধতার রিপোর্ট নেই",
    "band.sub": "হালনাগাদ: {time}", "band.verified": "{p}% রিপোর্ট অন্যদের দ্বারা নিশ্চিত",
    "map.title": "জলাবদ্ধতার মানচিত্র",
    "sev.clear": "পরিষ্কার", "sev.watch": "সতর্ক", "sev.high": "ঝুঁকিপূর্ণ", "sev.critical": "বিপজ্জনক",
    "rel.high": "ভালোভাবে নিশ্চিত", "rel.medium": "আংশিক নিশ্চিত", "rel.low": "অনিশ্চিত",
    "tab.active": "সক্রিয়", "tab.resolved": "সমাধান হয়েছে", "tab.expired": "মেয়াদোত্তীর্ণ",
    "tbl.title": "রিপোর্ট", "tbl.location": "অবস্থান", "tbl.severity": "মাত্রা", "tbl.depth": "গভীরতা",
    "tbl.reliability": "নির্ভরযোগ্যতা", "tbl.reported": "রিপোর্টের সময়", "tbl.empty": "এই ট্যাবে কোনো রিপোর্ট নেই।",
    "act.confirm": "নিশ্চিত করুন", "act.focus": "মানচিত্রে দেখুন", "act.route": "নিরাপদ রুট খুঁজুন",
    "act.resolve": "সমাধান হয়েছে চিহ্নিত করুন", "act.report": "জলাবদ্ধতা জানান", "act.more": "আরও অ্যাকশন",
    "route.title": "নিরাপদ রুট", "route.safest": "সবচেয়ে নিরাপদ রুট", "route.fastest": "সবচেয়ে দ্রুত রুট",
    "route.dry": "জলাবদ্ধ এলাকা এড়িয়ে চলে", "route.crosses": "{n}টি জলাবদ্ধ এলাকা পার হয়",
    "route.empty": "রুট তুলনা করতে মানচিত্রে শুরু ও গন্তব্য বেছে নিন।",
    "route.clear": "রুট মুছুন", "route.vehicles": "যেতে পারবেন?",
    "route.maxdepth": "নিরাপদ রুটে সবচেয়ে গভীর পানি: {cm} সেমি",
    "route.min": "{n} মিনিট", "route.km": "{n} কিমি",
    "veh.walking": "হেঁটে", "veh.rickshaw": "রিকশা", "veh.car": "গাড়ি",
    "vs.ok": "চলাচলযোগ্য", "vs.risky": "ঝুঁকিপূর্ণ", "vs.blocked": "চলাচল অযোগ্য",
    "alert.title": "জরুরি মনোযোগ দরকার", "alert.none": "এই মুহূর্তে কোনো ঝুঁকিপূর্ণ বা বিপজ্জনক রিপোর্ট নেই।",
    "alert.new": "নতুন বিপজ্জনক রিপোর্ট",
    "rep.title": "জলাবদ্ধতা জানান", "rep.desc": "পানি কতটা গভীর অন্যদের জানান। রিপোর্টের মেয়াদ নিজে থেকেই শেষ হয়।",
    "rep.name": "রাস্তা বা এলাকার নাম", "rep.depth": "পানির গভীরতা (সেমি)", "rep.notes": "মন্তব্য (ঐচ্ছিক)",
    "rep.submit": "রিপোর্ট পাঠান", "rep.cancel": "বাতিল", "rep.sent": "রিপোর্ট পাঠানো হয়েছে",
    "rep.pick": "আগে মানচিত্রে অবস্থান বেছে নিন।",
    "rep.err.name": "কমপক্ষে ৩টি অক্ষর লিখুন।", "rep.err.depth": "০ থেকে ৩০০ সেমির মধ্যে গভীরতা লিখুন।",
  },
};

const PrefsContext = createContext(null);
const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage can be unavailable */ } };

export function PrefsProvider({ children }) {
  const [lang, setLang] = useState(() => read("fr.lang", "en"));
  const [lowData, setLowData] = useState(() => read("fr.lowdata", "0") === "1");

  useEffect(() => { write("fr.lang", lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { write("fr.lowdata", lowData ? "1" : "0"); }, [lowData]);

  const t = useCallback(
    (key, vars) => {
      const s = DICT[lang][key] ?? DICT.en[key] ?? key;
      return vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "") : s;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, lowData, setLowData, t }), [lang, lowData, t]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("Wrap your app in <PrefsProvider>.");
  return ctx;
}
