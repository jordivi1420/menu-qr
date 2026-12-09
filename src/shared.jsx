export function BrandMark({ size = 40, className = '' }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 48 48" fill="none"
      className={className} aria-hidden="true" focusable="false"
    >
      <circle cx="24" cy="24" r="21.8" stroke="currentColor" strokeWidth="1.25" />
      <path d="M8.5 26h31M14 32c3.3 0 3.3-2 6.7-2 3.3 0 3.3 2 6.6 2 3.4 0 3.4-2 6.7-2M18 36c2 0 2-1 4-1s2 1 4 1 2-1 4-1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M16.7 26a7.3 7.3 0 1 1 14.6 0M24 12v3.5m-9.4 1.1 2.4 2.5m16.4-2.5-2.4 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
