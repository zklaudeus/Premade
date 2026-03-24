"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Animates a number from 0 → target with easeOutExpo.
 * Only starts when `start` becomes true (use with IntersectionObserver).
 */
export function useCountUp(target: number, duration = 1000, start = false): number {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number>(0);

  const animate = useCallback(() => {
    const startTime = performance.now();
    const from = 0;
    const delta = target - from;
    const isInt = Number.isInteger(target);

    function tick(now: number) {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      // easeOutExpo — fast start, elegant deceleration
      const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
      const current = from + delta * eased;
      setValue(isInt ? Math.round(current) : Math.round(current * 100) / 100);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setValue(target);
      }
    }

    rafRef.current = requestAnimationFrame(tick);
  }, [target, duration]);

  useEffect(() => {
    if (!start) return;
    animate();
    return () => cancelAnimationFrame(rafRef.current);
  }, [start, animate]);

  // Reset if target changes while not animating
  // biome-ignore lint/correctness/useExhaustiveDependencies: target triggers reset intentionally
  useEffect(() => {
    if (!start) setValue(0);
  }, [target, start]);

  return value;
}

/**
 * Hook to detect when a ref enters the viewport (once).
 */
export function useInView(threshold = 0.2) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, inView };
}
