export function Barbell({ width }: { width: number }) {
  return (
    <svg aria-hidden="true" width={width} viewBox="0 0 240 96" fill="currentColor">
      <path d="M0 43h13v10H0zm75 0h90v10H75zm152 0h13v10h-13z" />
      {[false, true].map((reverse) => (
        <g key={String(reverse)} transform={reverse ? "translate(240) scale(-1 1)" : undefined}>
          <rect x="17" y="28" width="11" height="40" rx="3" />
          <rect x="32" y="14" width="16" height="68" rx="4" />
          <rect x="52" y="4" width="19" height="88" rx="5" />
        </g>
      ))}
    </svg>
  );
}
