import { useEffect, useRef, useState } from 'react';

/**
 * True once the element has scrolled into view. Fires once (the element stays "in").
 * Falls back to "in" immediately when IntersectionObserver is missing (old browsers, test runners)
 * or when the person prefers reduced motion, so content is never stuck hidden.
 */
export function useInView({ rootMargin = '0px 0px -8% 0px', threshold = 0.05 } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin, threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin, threshold]);

  return [ref, inView];
}
