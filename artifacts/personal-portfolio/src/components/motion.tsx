import { useEffect, useRef, useState, type ReactNode, type ElementType } from 'react';

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function useInView<T extends Element>(threshold = 0.15) {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, seen };
}

/** Fades content up the first time it enters the viewport. */
export function Reveal({
  as: Tag = 'div',
  delay = 0,
  className = '',
  children,
  ...rest
}: {
  as?: ElementType;
  delay?: number;
  className?: string;
  children: ReactNode;
  [key: string]: unknown;
}) {
  const { ref, seen } = useInView<HTMLElement>();
  return (
    <Tag
      ref={ref}
      className={`reveal ${delay > 0 ? `reveal-step-${Math.min(12, Math.max(1, Math.round(delay / 70)))}` : ''} ${seen ? 'is-in' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Counts up to a value once visible. The final text is always in the accessible name. */
export function CountUp({
  value,
  prefix = '',
  suffix = '',
  finalText,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  finalText: string;
}) {
  const { ref, seen } = useInView<HTMLSpanElement>(0.5);
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    if (!seen) return;
    if (prefersReducedMotion()) {
      setN(value);
      return;
    }
    const start = performance.now();
    const dur = 1300;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, value]);
  const done = n === null || n === value;
  return (
    <span ref={ref} className="num">
      <span aria-hidden="true">{done ? finalText : `${prefix}${n.toLocaleString('en-US')}${suffix}`}</span>
      {/* A plain span cannot carry aria-label, so screen readers get the final number as hidden text. */}
      <span className="sr-only">{finalText}</span>
    </span>
  );
}
