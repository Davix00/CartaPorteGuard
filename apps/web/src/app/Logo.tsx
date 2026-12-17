/** Marca de la app: documento con palomita sobre el color primario. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path
        d="M10 8.5h8.5l4 4V23a1.5 1.5 0 0 1-1.5 1.5H10A1.5 1.5 0 0 1 8.5 23V10A1.5 1.5 0 0 1 10 8.5Z"
        fill="none"
        className="stroke-on-primary"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="m12 17.5 2.6 2.6 5-5.2" fill="none" className="stroke-on-primary" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
