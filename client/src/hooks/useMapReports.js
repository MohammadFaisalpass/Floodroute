import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchNearbyReports } from '../lib/api.js';
import { supabase } from '../lib/supabaseClient.js';

export const POLL_INTERVAL_MS = 60_000;
const DEBOUNCE_MS = 350;
const REALTIME_TOPIC = 'map:reports';

/**
 * Loads the reports for the current map viewport and keeps them fresh:
 *  1. refetches (debounced) whenever the viewport, filters or page size change;
 *  2. listens for Supabase Realtime "report_changed" broadcasts and refetches;
 *  3. polls every 60 s as a fallback (also covers Realtime being off or disconnected).
 * The broadcast carries no report data, it is only a hint, so access control still lives in the API.
 * Every timer, request and subscription is cleaned up on unmount.
 */
export function useMapReports({ bounds, depths, statuses, demo, limit, enabled = true }) {
  const [state, setState] = useState({
    reports: [],
    simulations: [],
    pagination: null,
    generatedAt: null,
    cachedAt: null,
    stale: false,
    dataWarning: '',
    loading: false,
    error: '',
    hasLoaded: false,
  });
  const [refreshTick, setRefreshTick] = useState(0);
  const [live, setLive] = useState(supabase ? 'connecting' : 'polling'); // connecting | realtime | polling

  const depthsKey = depths.join(',');
  const statusesKey = statuses.join(',');

  useEffect(() => {
    if (!enabled || !bounds) return undefined;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, loading: true, error: '' }));
      try {
        const clampedBounds = (() => {
          const maxSpan = 7.9;
          let { south, north, west, east } = bounds;
          if (north - south > maxSpan) {
            const midLat = (north + south) / 2;
            south = midLat - maxSpan / 2;
            north = midLat + maxSpan / 2;
          }
          if (east - west > maxSpan) {
            const midLng = (east + west) / 2;
            west = midLng - maxSpan / 2;
            east = midLng + maxSpan / 2;
          }
          return { south, north, west, east };
        })();
        const body = await fetchNearbyReports(
          { bounds: clampedBounds, depths: depthsKey.split(',').filter(Boolean), statuses: statusesKey.split(',').filter(Boolean), demo, limit },
          controller.signal,
        );
        setState({
          reports: body.reports,
          simulations: body.simulations ?? [],
          pagination: body.pagination,
          generatedAt: body.generated_at,
          cachedAt: body.cached_at ?? null,
          stale: Boolean(body.stale),
          dataWarning: body.data_warning ?? '',
          loading: false,
          error: '',
          hasLoaded: true,
        });
      } catch (err) {
        if (err.name === 'AbortError') return;
        setState((s) => ({
          ...s,
          loading: false,
          error: err.message || 'Could not load reports. Check your connection and try again.',
        }));
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [bounds, depthsKey, statusesKey, demo, limit, enabled, refreshTick]);

  // Polling fallback (skips ticks while the tab is hidden).
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setRefreshTick((t) => t + 1);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  // Realtime hint channel.
  useEffect(() => {
    if (!supabase) return undefined;
    let debounce;
    const channel = supabase
      .channel(REALTIME_TOPIC)
      .on('broadcast', { event: 'report_changed' }, () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => setRefreshTick((t) => t + 1), 500);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setLive('realtime');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setLive('polling');
      });

    return () => {
      clearTimeout(debounce);
      supabase.removeChannel(channel);
    };
  }, []);

  const refresh = useCallback(() => setRefreshTick((t) => t + 1), []);

  return useMemo(() => ({ ...state, live, refresh }), [state, live, refresh]);
}
