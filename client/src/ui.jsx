import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { api, slug } from './api';
import { Icon, STATUS_ICON } from './icons.jsx';

export const StatusBadge = ({ status, icon }) => <span className={'badge st-' + slug(status)}>{icon && <Icon name={STATUS_ICON[status]} size={13} />}{status}</span>;
export const ReportBadge = ({ status }) => <span className={'badge rs-' + slug(status)}>{status}</span>;
export const UrgencyBadge = ({ urgency }) => <span className={'badge u-' + slug(urgency)}>{urgency}</span>;

// ---- Data refresh: bump() makes every mounted useApi() refetch (after a report, inspection, edit...) ----
const DataCtx = createContext({ version: 0, bump: () => {} });
export function DataProvider({ children }) {
  const [version, setVersion] = useState(0), bump = useCallback(() => setVersion(v => v + 1), []);
  const value = useMemo(() => ({ version, bump }), [version, bump]);
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}
export const useBump = () => useContext(DataCtx).bump;

// Fetch with loading / error state; pass null to skip. Data stays on screen while a refresh is running, but is dropped when the path changes.
export function useApi(path) {
  const { version } = useContext(DataCtx);
  const [s, setS] = useState({ path: null, data: null, error: '', loading: !!path }), [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let on = true;
    setS(x => ({ ...x, loading: true, error: '' }));
    api(path).then(data => on && setS({ path, data, error: '', loading: false })).catch(e => on && setS({ path, data: null, error: e.message, loading: false }));
    return () => { on = false; };
  }, [path, tick, version]);
  const fresh = s.path === path, reload = useCallback(() => setTick(t => t + 1), []);
  return { data: path && fresh ? s.data : null, error: path && fresh ? s.error : '', loading: !!path && (!fresh || (s.loading && s.data == null)), reload };
}

// Filters live in the URL so they survive page changes and back navigation
export function useFilters() {
  const [sp, setSp] = useSearchParams();
  const values = Object.fromEntries([...sp]);
  const set = patch => {
    const n = { ...values, ...patch };
    if (!('page' in patch)) n.page = '1';
    Object.keys(n).forEach(k => (n[k] === '' || n[k] == null || (k === 'page' && n[k] === '1')) && delete n[k]);
    setSp(n, { replace: true });
  };
  return [values, set, () => setSp({}, { replace: true })];
}

// The filters that are currently applied, each removable in place, so the list never hides why it is short
const CHIP_LABEL = {
  awaiting: 'Awaiting inspection', inspected: 'Recently inspected', never: 'Never inspected',
  'room workstation': 'Room and workstation', '-dateAdded': 'Newest first', '-lastReported': 'Last reported',
  active: 'Unresolved only'
};
export const chipLabel = (value, prefix = '') => `${prefix}${CHIP_LABEL[value] || value}`;
export function FilterChips({ items }) {
  if (!items.length) return null;
  return <div className="chips-active" aria-label="Filters applied">
    {items.map(it => <button type="button" key={it.key} className="chip-rem" onClick={it.onRemove} title={`Remove ${it.label.toLowerCase()}`}>
      <span className="chip-text">{it.label}</span><Icon name="x" size={12} /><span className="sr"> (remove filter)</span>
    </button>)}
  </div>;
}

export function State({ loading, error, empty, children }) {
  if (loading) return <p className="state" role="status">Loading…</p>;
  if (error) return <p className="state error" role="alert">{error}</p>;
  if (empty) return <p className="state">{empty}</p>;
  return children;
}

// Page numbers to show: the first and last page plus a window around the current one, with null where pages are skipped
// (at most seven items, e.g. 1 2 3 4 5 … 99 or 1 … 49 50 51 … 99)
const pageItems = (page, pages) => {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  if (page <= 5) return [1, 2, 3, 4, 5, null, pages];
  if (page >= pages - 4) return [1, null, pages - 4, pages - 3, pages - 2, pages - 1, pages];
  return [1, null, page - 1, page, page + 1, null, pages];
};

export function Pager({ page, pages, total, onPage }) {
  return (
    <nav className="pager" aria-label="Pagination">
      <button type="button" className="pager-step" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <Icon name="chevron" size={18} className="pager-chev left" />Previous
      </button>
      <span className="pager-nums">{pageItems(page, pages).map((n, i) => n === null
        ? <span key={'gap' + i} className="pager-gap" aria-hidden="true">…</span>
        : <button type="button" key={n} className={'pager-num' + (n === page ? ' on' : '')} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>
            {n}<span className="sr"> (page {n})</span>
          </button>)}</span>
      <button type="button" className="pager-step" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next<Icon name="chevron" size={18} className="pager-chev right" />
      </button>
      <span className="sr">{total} record{total === 1 ? '' : 's'}, page {page} of {pages}</span>
    </nav>
  );
}

// ---- Modal: the single dialog used by every form and confirmation ----
// Dims and blurs the page (CSS: html.modal-open #root), makes it inert, traps focus, closes with Escape, locks background scroll and
// restores focus to whatever opened it. The backdrop is deliberately NOT a close target, so a stray click cannot discard a half-filled form.
const stack = [];
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
export function Modal({ title, children, footer, onClose, size = 'md', busy = false, role = 'dialog' }) {
  const ref = useRef(), id = useId(), token = useRef({}), closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const opener = document.activeElement, rootEl = document.getElementById('root'), me = token.current;
    stack.push(me);
    document.documentElement.classList.add('modal-open');
    rootEl?.setAttribute('inert', ''); rootEl?.setAttribute('aria-hidden', 'true');
    const focusFirst = () => { const body = ref.current.querySelector('.modal-body'); (body?.querySelector('[data-autofocus],input:not([type=hidden]):not([type=file]),select,textarea') || ref.current.querySelector(FOCUSABLE) || ref.current).focus(); };
    focusFirst();
    const key = e => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') { e.stopPropagation(); if (document.querySelector('.select-pop')) return; if (!ref.current.dataset.busy) closeRef.current?.(); return; }
      if (e.key !== 'Tab') return;
      const f = [...ref.current.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null || x === document.activeElement);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !ref.current.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !ref.current.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('keydown', key, true);
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) { document.documentElement.classList.remove('modal-open'); rootEl?.removeAttribute('inert'); rootEl?.removeAttribute('aria-hidden'); }
      if (opener && document.contains(opener) && typeof opener.focus === 'function') opener.focus();
    };
  }, []);
  return createPortal(
    <div className="overlay">
      <div className={'modal modal-' + size} role={role} aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1} data-busy={busy ? '1' : undefined}>
        <header className="modal-head"><h2 id={id}>{title}</h2><button type="button" className="btn ghost icon-btn" onClick={onClose} disabled={busy} aria-label={`Close: ${title}`}><Icon name="x" /></button></header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>, document.body);
}

export function Confirm({ title, children, confirmLabel = 'Confirm', danger, busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} size="sm" busy={busy} onClose={onCancel} role="alertdialog"
      footer={<><button className="btn secondary" onClick={onCancel} disabled={busy}>Cancel</button><button className={'btn' + (danger ? ' danger' : '')} disabled={busy} onClick={onConfirm}>{busy ? 'Working…' : confirmLabel}</button></>}>
      {children}
    </Modal>
  );
}

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const push = useCallback((message, kind = 'success') => {
    const id = Math.random();
    setList(l => [...l, { id, message, kind }]);
    setTimeout(() => setList(l => l.filter(t => t.id !== id)), 6000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {createPortal(<div className="toasts" aria-live="polite">{list.map(t => <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={'toast ' + t.kind}>{t.message}</div>)}</div>, document.body)}
    </ToastCtx.Provider>
  );
}

// After a failed submit, move focus to the first field marked aria-invalid so keyboard users land on the problem
export function useFocusFirstError(errs) {
  useEffect(() => {
    if (!errs || !Object.keys(errs).length) return;
    document.querySelector('.modal [aria-invalid="true"]')?.focus();
  }, [errs]);
}

export function Field({ label, error, required, hint, children, className = '' }) {
  return <label className={'field ' + className}><span>{label}{required && <b aria-hidden="true"> *</b>}</span>{children}{hint && <small className="muted">{hint}</small>}{error && <small className="error" role="alert">{error}</small>}</label>;
}
