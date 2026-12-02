/**
 * Local Thầy Vinh wordmark: the external logo image (thayvinhtoan.vn/assets/...) can return 403,
 * so the shell draws its own mark — a squared-notebook tile with a serif V and a gold point.
 */
export function BrandMark({ tone = "ink", sub }: { tone?: "ink" | "paper"; sub?: string }) {
  return (
    <span className={`tv-brand tv-brand-${tone}`}>
      <svg className="tv-brand-tile" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect width="40" height="40" rx="10" className="tv-brand-bg" />
        <path d="M10 0v40M20 0v40M30 0v40M0 10h40M0 20h40M0 30h40" className="tv-brand-grid" />
        <path d="M11.5 11.5 20 29l8.5-17.5" className="tv-brand-v" />
        <circle cx="30.5" cy="28.5" r="2.6" className="tv-brand-dot" />
      </svg>
      <span className="tv-brand-text">
        <span className="tv-brand-name">Thầy Vinh Toán</span>
        {sub ? <span className="tv-brand-sub">{sub}</span> : null}
      </span>
    </span>
  );
}
