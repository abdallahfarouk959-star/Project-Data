import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useReducedMotion } from './useReducedMotion';

const formatters = new Map<string, Intl.NumberFormat>();
function numberFormat(decimals: number, digits: number, grouping: boolean) {
  const key = [decimals, digits, grouping].join(':');
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals, maximumFractionDigits: decimals,
      minimumIntegerDigits: digits, useGrouping: grouping
    });
    formatters.set(key, formatter);
  }
  return formatter;
}
const integers = numberFormat(0, 1, true);
const defaultFormat = (number: number) => integers.format(Math.round(number));

type Props = { value: number; format?: (number: number) => string; className?: string; animate?: boolean; delay?: number };

export function CountUpMetric({ value, format = defaultFormat, className = '', animate = true, delay }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const counter = useRef({ value: 0 });
  const entered = useRef(false);
  const reduced = useReducedMotion();
  const safe = Number.isFinite(value) ? value : 0;
  const final = format(safe);
  const token = final.match(/-?[\d,]+(?:\.\d+)?/);
  const coefficient = Number(token?.[0].replaceAll(',', '') ?? 0);
  const decimals = token?.[0].split('.')[1]?.length ?? 0;
  const integer = token?.[0].replace('-', '').split('.')[0] ?? '0';
  const digits = /^0\d/.test(integer) ? integer.length : 1;
  const formatter = numberFormat(decimals, Math.min(21, digits), integer.includes(','));
  const render = (number: number) => {
    if (number === safe) return final;
    const amount = safe === 0 ? 0 : coefficient * number / safe;
    const numeric = formatter.format(amount);
    return token ? final.replace(token[0], numeric) : format(number);
  };
  const initial = useRef<string>();
  initial.current ??= reduced || !animate ? final : render(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const write = (value: string) => {
      const node = element.firstChild;
      if (node?.nodeType === Node.TEXT_NODE) {
        if (node.nodeValue !== value) node.nodeValue = value;
      } else if (element.textContent !== value) element.textContent = value;
    };
    if (reduced || !animate) {
      counter.current.value = safe;
      write(final);
      return;
    }
    let tween: gsap.core.Tween | undefined;
    let observer: IntersectionObserver | undefined;
    const card = element.closest<HTMLElement>('.metric,.stat-tile,.insight-kpi,.academic-card,.student-card,.database-live-counters>div');
    const siblings = card?.parentElement?.children;
    const index = card && siblings ? Array.from(siblings).indexOf(card) : 0;
    const stagger = delay ?? Math.max(0, index) * .05;
    const start = (duration: number, wait = 0, replay = false) => {
      tween?.kill();
      if (replay) counter.current.value = safe * .9;
      write(render(counter.current.value));
      tween = gsap.to(counter.current, {
        value: safe, duration, delay: wait, ease: 'power3.out',
        onUpdate: () => write(render(counter.current.value)),
        onComplete: () => write(final)
      });
    };
    const enter = () => {
      const first = !entered.current;
      entered.current = true;
      observer?.disconnect();
      start(1.5, first ? stagger : 0);
    };
    if (entered.current) start(1.5);
    else {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) enter();
      }, { threshold: .15 });
      observer.observe(element);
    }
    const parent = card ?? element.closest<HTMLElement>('.chroma-card,.status-row,.match-score,.payroll-summary>span,.db-health,.nav-count,.result-meta,tr,.badge,.result-count,button') ?? element;
    const hover = () => { if (entered.current && !tween?.isActive()) start(.25, 0, true); };
    const visibility = () => { if (document.hidden) tween?.pause(); else tween?.resume(); };
    parent.addEventListener('mouseenter', hover);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      observer?.disconnect(); tween?.kill();
      parent.removeEventListener('mouseenter', hover);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [safe, final, reduced, animate, delay]);
  return <span className={`count-up ${className}`} aria-label={final} data-value={final}><span ref={ref} aria-hidden="true">{initial.current}</span></span>;
}
