// Simple line icons (stroke only, inherit currentColor). Always decorative: the visible text carries the meaning.
const P = {
  home: <path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  map: <><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></>,
  monitor: <><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></>,
  clipboard: <><rect x="6" y="4" width="12" height="17" rx="1.5" /><path d="M9 4V3h6v1M9 10h6M9 14h6" /></>,
  admin: <><path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  logout: <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9" />,
  login: <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h11" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  alert: <><path d="M12 4 2.5 20h19z" /><path d="M12 10v4M12 17.5v.01" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  wrench: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />,
  ban: <><circle cx="12" cy="12" r="9" /><path d="M6 18 18 6" /></>,
  minus: <path d="M6 12h12" />,
  printer: <><path d="M7 9V3h10v6M7 17H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-3" /><rect x="7" y="14" width="10" height="7" /></>,
  projector: <><rect x="3" y="8" width="18" height="9" rx="2" /><circle cx="8.5" cy="12.5" r="2.5" /><path d="M15 11h3M15 14h3M6 17v2M18 17v2" /></>,
  router: <><rect x="3" y="13" width="18" height="6" rx="1.5" /><path d="M7 16h.01M11 16h.01M8 9a6 6 0 0 1 8 0M10.5 11.5a2.5 2.5 0 0 1 3 0" /></>,
  switch: <><rect x="3" y="8" width="18" height="8" rx="1.5" /><path d="M7 12h.01M10 12h.01M13 12h.01M16 12h.01" /></>,
  ups: <><rect x="3" y="7" width="16" height="10" rx="1.5" /><path d="M21 11v2M11 9l-2 3h4l-2 3" /></>,
  ac: <><rect x="3" y="5" width="18" height="7" rx="1.5" /><path d="M7 15c0 1.5-1 2-1 3.5M12 15c0 1.5-1 2-1 3.5M17 15c0 1.5-1 2-1 3.5" /></>,
  fan: <><circle cx="12" cy="12" r="1.6" /><path d="M12 10.4C10.5 6 11 3 13.5 3.5c2 .6 1.5 4.5-1.5 6.9zM13.6 12c4.4-1.5 7.4-1 6.9 1.5-.6 2-4.5 1.5-6.9-1.5zM12 13.6c1.5 4.4 1 7.4-1.5 6.9-2-.6-1.5-4.5 1.5-6.9zM10.4 12C6 13.5 3 13 3.5 10.5c.6-2 4.5-1.5 6.9 1.5z" /></>,
  chevron: <path d="M6 9l6 6 6-6" />,
  box: <path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" />,
  door: <path d="M5 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17M3 21h18M12 12h.01" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>
};
export const CATEGORY_ICON = { 'Desktop PC': 'monitor', Monitor: 'monitor', Printer: 'printer', Projector: 'projector', Router: 'router', 'Network Switch': 'switch', UPS: 'ups', 'Air Conditioner': 'ac', 'Electric Fan': 'fan' };
export const STATUS_ICON = { Working: 'check', 'Needs Attention': 'alert', Broken: 'ban', 'Under Repair': 'wrench', Replaced: 'minus' };
export function Icon({ name, size = 18, className = '' }) {
  return <svg className={'icon ' + className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{P[name] || P.box}</svg>;
}
