import { useCallback } from 'react';

/** Feeds --mx / --my to an element so the .fr-spot gradient follows the pointer. */
export function useSpotlight() {
  return useCallback((event) => {
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    el.style.setProperty('--my', `${event.clientY - rect.top}px`);
  }, []);
}
