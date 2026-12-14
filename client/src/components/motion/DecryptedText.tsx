import { useEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*<>';
export function DecryptedText({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const reduced = useReducedMotion();
  const animate = (duration = 420) => {
    cancelAnimationFrame(frame.current);
    const element = ref.current;
    if (!element) return;
    const node = element.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    if (reduced) {
      node.nodeValue = text;
      element.classList.remove('is-scrambling');
      return;
    }
    element.classList.add('is-scrambling');
    let start: number | undefined;
    let last = -Infinity;
    const characters = Array.from(text);
    const tick = (time: number) => {
      start ??= time;
      const progress = Math.min(1, (time - start) / duration);
      if (time - last >= 32 || progress === 1) {
        last = time;
        const value = progress === 1 ? text : characters.map((character, index) =>
          character === ' ' || index < characters.length * progress ? character : alphabet[Math.floor(Math.random() * alphabet.length)]
        ).join('');
        if (node.nodeValue !== value) node.nodeValue = value;
      }
      if (progress < 1) frame.current = requestAnimationFrame(tick);
      else element.classList.remove('is-scrambling');
    };
    frame.current = requestAnimationFrame(tick);
  };
  useEffect(() => { animate(); return () => cancelAnimationFrame(frame.current); }, [text, reduced]);
  return <span className={`decrypted-text ${className}`} aria-label={text} onMouseEnter={() => animate(280)}><span ref={ref} aria-hidden="true">{text}</span></span>;
}
