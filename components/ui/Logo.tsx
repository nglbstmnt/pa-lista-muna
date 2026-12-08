/** The PaLista mark: a kuwaderno page with three lines and a red tick. */
export function LogoMark({ size = 52 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#1A1714" />
      <rect x="3" y="3" width="58" height="58" rx="13" fill="#F5C518" />
      <path d="M14 20h22M14 30h18M14 40h12" stroke="#1A1714" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M33 38l7 7 13-17" fill="none" stroke="#C8331F" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
