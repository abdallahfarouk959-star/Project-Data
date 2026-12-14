import { Children, Fragment, isValidElement, ReactNode, SelectHTMLAttributes, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { gsap } from 'gsap';
import { useReducedMotion } from '../motion/useReducedMotion';

type Option = { value: string; label: string; disabled: boolean };
type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'multiple' | 'size'> & { onChange?: (event: { target: { value: string; name: string }; currentTarget: { value: string; name: string } }) => void };
function optionsFrom(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap(child => {
    if (!isValidElement(child)) return [];
    if (child.type === Fragment) return optionsFrom(child.props.children);
    const label = Children.toArray(child.props.children).join('');
    return [{ value: String(child.props.value ?? label), label, disabled: Boolean(child.props.disabled) }];
  });
}

export function ChromaSelect({ children, value, defaultValue, onChange, name = '', required, disabled, className = '', id, autoFocus, ...props }: Props) {
  const options = optionsFrom(children);
  const [local, setLocal] = useState(String(defaultValue ?? options[0]?.value ?? ''));
  const requested = String(value ?? local);
  const selected = options.some(option => option.value === requested) ? requested : options.find(option => !option.disabled)?.value ?? '';
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const typeahead = useRef({ text: '', time: 0 });
  const uid = useId();
  const reduced = useReducedMotion();
  const owner = trigger.current?.closest<HTMLElement>('.modal-backdrop') ?? document.fullscreenElement ?? document.body;
  const label = options.find(option => option.value === selected)?.label ?? options[0]?.label ?? 'Select';
  const close = (focus = false) => {
    if (focus) trigger.current?.focus();
    if (!menu.current || reduced) { setOpen(false); return; }
    closing.current = true;
    gsap.to(menu.current, { opacity: 0, y: -4, duration: .12, overwrite: true, onComplete: () => { closing.current = false; setOpen(false); } });
  };
  const show = (last = false) => {
    if (disabled) return;
    closing.current = false;
    const index = options.findIndex(option => option.value === selected && !option.disabled);
    setActive(index >= 0 ? index : last ? options.map((option, index) => option.disabled ? -1 : index).filter(index => index >= 0).pop() ?? -1 : options.findIndex(option => !option.disabled));
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    setLocal(option.value);
    const target = { value: option.value, name };
    onChange?.({ target, currentTarget: target });
    close(true);
  };
  useEffect(() => {
    const form = trigger.current?.form;
    const reset = () => setLocal(String(defaultValue ?? options[0]?.value ?? ''));
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [defaultValue, children]);
  useLayoutEffect(() => {
    if (!open || !menu.current || !trigger.current) return;
    const element = menu.current;
    const position = () => {
      const rect = trigger.current!.getBoundingClientRect();
      const modal = owner instanceof HTMLElement && owner.matches('[aria-modal="true"]') ? owner : null;
      const origin = modal?.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 12;
      const height = Math.min(260, Math.max(40, below < 150 ? rect.top - 12 : below));
      const top = Math.max(8, below < 150 ? rect.top - Math.min(element.scrollHeight, height) - 5 : rect.bottom + 5);
      element.style.position = modal ? 'absolute' : 'fixed';
      element.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)) - (origin?.left ?? 0) + (modal?.scrollLeft ?? 0)}px`;
      element.style.top = `${top - (origin?.top ?? 0) + (modal?.scrollTop ?? 0)}px`;
      element.style.width = `${Math.min(rect.width, window.innerWidth - 16)}px`;
      element.style.maxHeight = `${height}px`;
    };
    position();
    element.focus({ preventScroll: true });
    const tween = gsap.fromTo(element, { opacity: reduced ? 1 : 0, y: reduced ? 0 : -6 }, { opacity: 1, y: 0, duration: .16, force3D: true, ease: 'power3.out' });
    const outside = (event: PointerEvent) => { if (!element.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) close(); };
    const scroll = (event: Event) => { if (!element.contains(event.target as Node)) position(); };
    document.addEventListener('pointerdown', outside); window.addEventListener('resize', position); document.addEventListener('scroll', scroll, true);
    return () => { tween.kill(); gsap.killTweensOf(element); document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', position); document.removeEventListener('scroll', scroll, true); };
  }, [open, owner, reduced]);
  useEffect(() => { if (open) menu.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active, open]);
  const move = (direction: number) => {
    for (let step = 1; step <= options.length; step++) {
      const index = (active + direction * step + options.length) % options.length;
      if (!options[index].disabled) { setActive(index); return; }
    }
  };
  return <span className={`chroma-select ${className}`}>
    <button ref={trigger} id={id} type="button" className="chroma-select-trigger" role="combobox" aria-expanded={open} aria-controls={`${uid}-list`} aria-haspopup="listbox" aria-required={required} aria-label={props['aria-label'] ?? trigger.current?.closest('label')?.querySelector('span')?.textContent ?? options[0]?.label} aria-labelledby={props['aria-labelledby']} disabled={disabled} autoFocus={autoFocus} onClick={() => open ? close() : show()} onKeyDown={event => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) { event.preventDefault(); show(event.key === 'ArrowUp'); }
    }}><span>{label}</span><span aria-hidden="true" className="chroma-select-chevron"/></button>
    <input type="hidden" name={name || undefined} value={selected} disabled={disabled}/>
    {required && <input className="chroma-select-validation" tabIndex={-1} aria-hidden="true" required disabled={disabled} value={selected} onChange={() => undefined} onInvalid={event => { event.preventDefault(); trigger.current?.focus(); show(); }}/>}
    {open && createPortal(<div ref={menu} id={`${uid}-list`} className="chroma-select-menu" role="listbox" aria-label={props['aria-label'] ?? label} aria-activedescendant={active >= 0 ? `${uid}-${active}` : undefined} tabIndex={-1} data-lenis-prevent onKeyDown={event => {
      if (closing.current) return;
      event.stopPropagation();
      if (event.key === 'Tab') { close(true); return; }
      event.preventDefault();
      if (event.key === 'Escape') close(true);
      else if (event.key === 'ArrowDown') move(1);
      else if (event.key === 'ArrowUp') move(-1);
      else if (event.key === 'Enter' || event.key === ' ') choose(active);
      else if (event.key === 'Home') setActive(options.findIndex(option => !option.disabled));
      else if (event.key === 'End') setActive(options.map((option, index) => option.disabled ? -1 : index).filter(index => index >= 0).pop() ?? -1);
      else if (event.key.length === 1) {
        const now = performance.now();
        typeahead.current = { text: (now - typeahead.current.time < 600 ? typeahead.current.text : '') + event.key.toLowerCase(), time: now };
        const index = options.findIndex(option => !option.disabled && option.label.toLowerCase().startsWith(typeahead.current.text));
        if (index >= 0) setActive(index);
      }
    }}>{options.map((option, index) => <div key={`${option.value}-${index}`} id={`${uid}-${index}`} role="option" aria-selected={selected === option.value} aria-disabled={option.disabled} data-index={index} className={`chroma-select-option ${active === index ? 'is-focused' : ''}`} onPointerMove={() => { if (!option.disabled) setActive(index); }} onClick={() => choose(index)}>{option.label}</div>)}</div>, owner)}
  </span>;
}
