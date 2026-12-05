import { useEffect, useRef, useState } from 'react';

/**
 * Smoothly animates numeric KPI values when they change.
 * Respects prefers-reduced-motion by snapping immediately.
 */
export default function AnimatedCounter({ value = 0, decimals = 0, suffix = '', durationMs = 1100 }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  // Start at 0 so the number counts up the first time it appears (snaps when motion is reduced).
  const prefersReducedAtMount =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const [display, setDisplay] = useState(prefersReducedAtMount ? target : 0);
  const currentRef = useRef(prefersReducedAtMount ? target : 0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (prefersReduced || durationMs <= 0) {
      currentRef.current = target;
      setDisplay(target);
      return undefined;
    }

    const startVal = currentRef.current;
    const delta = target - startVal;
    if (Math.abs(delta) < 0.001) {
      setDisplay(target);
      return undefined;
    }

    let rafId;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 4); // quartic ease-out: fast start, long settle
      const next = startVal + delta * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : Math.round(display).toString();
  return (
    <span className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}
