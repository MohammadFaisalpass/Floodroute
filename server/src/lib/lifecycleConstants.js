// Shared lifecycle constants (no environment access, safe to import anywhere).

/** How long a report counts as "current". Keep in sync with public.report_live_window() in SQL. */
export const LIVE_WINDOW_HOURS = 3;
export const LIVE_WINDOW_MS = LIVE_WINDOW_HOURS * 60 * 60 * 1000;

/** Expired/cleared reports stay visible on the public map as history for this long. */
export const HISTORY_WINDOW_HOURS = 24;
export const HISTORY_WINDOW_MS = HISTORY_WINDOW_HOURS * 60 * 60 * 1000;

export const REPORT_STATUSES = ['active', 'expired', 'cleared', 'rejected'];
/** Statuses the public API may return ('rejected' is never public). */
export const PUBLIC_STATUSES = ['active', 'expired', 'cleared'];

export const NEARBY_LIMITS = {
  DEFAULT_LIMIT: 200,
  MAX_LIMIT: 500,
  MAX_PAGE: 1000,
  MAX_SPAN_DEG: 8, // allows country-wide Bangladesh viewports (~5.9° lat × ~4.7° lng) while still bounding queries
};
