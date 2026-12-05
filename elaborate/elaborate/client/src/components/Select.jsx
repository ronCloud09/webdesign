import { Children, isValidElement, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../icons.jsx';

// A styled <select>: same call sites (option children, value, onChange, disabled, aria-invalid) but the list is drawn by the app,
// so it follows the light/dark theme and matches the rest of the controls on every platform instead of the OS popup.

const MAX_H = 280;   // tallest the list gets before it scrolls
const text = node => Children.toArray(node).map(c => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join('');
const same = (a, b) => String(a ?? '') === String(b ?? '');

export default function Select({ value, onChange, disabled = false, children, className = '', ...rest }) {
  const options = useMemo(() => Children.toArray(children).filter(isValidElement).map((el, i) => ({
    key: el.key ?? i,
    value: el.props.value !== undefined ? el.props.value : text(el.props.children),
    label: text(el.props.children),
    disabled: !!el.props.disabled
  })), [children]);
  const current = options.find(o => same(o.value, value)) || null;
  const [open, setOpen] = useState(false), [active, setActive] = useState(0), [box, setBox] = useState(null);
  const trigger = useRef(null), pop = useRef(null), id = useId();

  // Fixed position under the trigger, flipping above it when the space below is short (a dialog near the bottom of the screen)
  const place = useCallback(() => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const below = innerHeight - r.bottom - 10, above = r.top - 10, up = below < 200 && above > below;
    setBox({ left: r.left, width: r.width, top: up ? Math.max(10, r.top - Math.min(MAX_H, above) - 6) : r.bottom + 6, maxH: Math.max(140, Math.min(MAX_H, up ? above : below)) });
  }, []);

  const openList = () => {
    if (disabled) return;
    place();
    setActive(Math.max(0, options.findIndex(o => same(o.value, value))));
    setOpen(true);
  };
  const choose = o => {
    if (!o || o.disabled) return;
    setOpen(false);
    trigger.current?.focus();
    if (!same(o.value, value)) onChange?.({ target: { value: String(o.value) } });
  };
  const move = step => setActive(i => {
    let n = i;
    for (let k = 0; k < options.length; k++) { n = (n + step + options.length) % options.length; if (!options[n].disabled) break; }
    return n;
  });

  useEffect(() => {
    if (!open) return;
    const onDown = e => { if (!pop.current?.contains(e.target) && !trigger.current?.contains(e.target)) setOpen(false); };
    const onScroll = e => { if (!pop.current?.contains(e.target)) place(); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
    };
  }, [open, place]);

  // Keep the highlighted row in view while arrowing through a long list
  useEffect(() => { if (open) pop.current?.querySelector('.select-opt.active')?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  const onKeyDown = e => {
    if (disabled) return;
    if (e.key === 'Tab') { setOpen(false); return; }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      if (!open) return openList();
      if (e.key === 'ArrowDown') move(1); else if (e.key === 'ArrowUp') move(-1);
      else if (e.key === 'Home') setActive(0); else setActive(options.length - 1);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (open) choose(options[active]); else openList(); }
  };

  const listId = id + '-list';
  return (
    <span className={'select-wrap ' + className}>
      <button type="button" ref={trigger} className="select-trigger" role="combobox" aria-expanded={open} aria-haspopup="listbox"
        aria-controls={open ? listId : undefined} aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
        disabled={disabled} onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKeyDown} {...rest}>
        <span className="select-value">{current ? current.label : ''}</span>
        <Icon name="chevron" size={14} className="select-chev" />
      </button>
      {open && box && createPortal(
        <div className="select-pop" ref={pop} style={{ left: box.left, top: box.top, width: box.width, maxHeight: box.maxH }}>
          <ul role="listbox" id={listId} aria-label={rest['aria-label']}>
            {options.map((o, i) => <li key={o.key} id={`${id}-opt-${i}`} role="option" aria-selected={same(o.value, value)} aria-disabled={o.disabled || undefined}
              className={'select-opt' + (i === active ? ' active' : '')}
              onMouseEnter={() => !o.disabled && setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(o)}>
              <span>{o.label}</span>{same(o.value, value) && <Icon name="check" size={14} />}
            </li>)}
          </ul>
        </div>, document.body)}
    </span>
  );
}
