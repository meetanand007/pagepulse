import { useEffect, useRef, useState, type RefObject } from 'react';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function useInViewOnce<T extends HTMLElement = HTMLDivElement>(
  options?: IntersectionObserverInit
): [RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [inView, setInView] = useState<boolean>(() => {
    return typeof IntersectionObserver === 'undefined' || reducedMotion;
  });

  useEffect(() => {
    if (inView || reducedMotion || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, ...options }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, reducedMotion, options]);

  return [ref, inView];
}

export function useCountUp(
  target: number,
  {
    durationMs = 750,
    decimals = 0,
    enabled = true,
  }: { durationMs?: number; decimals?: number; enabled?: boolean } = {}
): number {
  const reducedMotion = usePrefersReducedMotion();
  const canAnimate =
    enabled &&
    !reducedMotion &&
    typeof window !== 'undefined' &&
    typeof window.requestAnimationFrame === 'function' &&
    typeof IntersectionObserver !== 'undefined' &&
    Number.isFinite(target);

  const [displayValue, setDisplayValue] = useState<number>(() => (canAnimate ? 0 : target));
  const previousTargetRef = useRef<number>(canAnimate ? 0 : target);

  useEffect(() => {
    if (!canAnimate) {
      previousTargetRef.current = target;
      setDisplayValue(target);
      return;
    }

    const startValue = previousTargetRef.current;
    if (startValue === target) {
      setDisplayValue(target);
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (target - startValue) * eased;
      const factor = Math.pow(10, decimals);
      setDisplayValue(Math.round(current * factor) / factor);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      } else {
        previousTargetRef.current = target;
        setDisplayValue(target);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(frameId);
      previousTargetRef.current = target;
    };
  }, [target, durationMs, decimals, canAnimate]);

  return displayValue;
}
