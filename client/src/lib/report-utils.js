// UI-side helpers. The server-side expiry job stays the source of truth for deleting old reports.
export const REPORT_TTL_MIN = 360; // reports older than this count as expired in the UI

export const ageMin = (iso, now = Date.now()) =>
  Math.max(0, (now - new Date(iso).getTime()) / 60000);

export const freshness = (iso, ttl = REPORT_TTL_MIN) => {
  const a = ageMin(iso);
  return a < 30 ? "fresh" : a < 120 ? "aging" : a < ttl ? "stale" : "expired";
};

export const isExpired = (r) =>
  r.expires_at ? Date.now() > new Date(r.expires_at).getTime() : freshness(r.created_at) === "expired";

export const reportState = (r) => (r.resolved ? "resolved" : isExpired(r) ? "expired" : "active");

// Confirmations and freshness make a report more trustworthy.
export function reliability({ confirmations = 0, created_at }) {
  const bonus = { fresh: 20, aging: 10, stale: 0, expired: 0 }[freshness(created_at)];
  const score = Math.min(100, 40 + Math.min(confirmations * 10, 40) + bonus);
  return { score, label: score >= 75 ? "high" : score >= 55 ? "medium" : "low" };
}

export function timeAgo(iso, lang = "en") {
  const m = Math.round(ageMin(iso));
  const f = new Intl.RelativeTimeFormat(lang === "bn" ? "bn" : "en", { numeric: "auto" });
  return m < 60 ? f.format(-m, "minute") : m < 1440 ? f.format(-Math.round(m / 60), "hour") : f.format(-Math.round(m / 1440), "day");
}
