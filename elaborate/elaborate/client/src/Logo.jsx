// The eLABorate mark, drawn as SVG instead of a pasted bitmap: a teal processor chip (rounded body, solid core, two pins per side).
// Decorative — always sits next to the "eLABorate" wordmark, so it is hidden from screen readers.
const TEAL = 'logo-teal';

export default function Logo({ size = 30, className = '' }) {
  return (
    <svg className={'logo ' + className} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={TEAL} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5cf5da" /><stop offset=".55" stopColor="#1fd9be" /><stop offset="1" stopColor="#00987f" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${TEAL})`} strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M11.5 1.8v3.4M20.5 1.8v3.4M11.5 26.8v3.4M20.5 26.8v3.4M1.8 11.5h3.4M1.8 20.5h3.4M26.8 11.5h3.4M26.8 20.5h3.4" />
      </g>
      <rect x="6.6" y="6.6" width="18.8" height="18.8" rx="5.2" fill="none" stroke={`url(#${TEAL})`} strokeWidth="3.1" />
      <rect x="12.4" y="12.4" width="7.2" height="7.2" rx="2.2" fill={`url(#${TEAL})`} />
    </svg>
  );
}
