import { useEffect } from 'react';

/** Sets the browser tab title so each route is distinguishable. */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | FloodRoute` : 'FloodRoute';
  }, [title]);
}
