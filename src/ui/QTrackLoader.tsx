import './QTrackLoader.css';

/**
 * QTrack loading animation.
 *
 * <QTrackLoader />                         inline spinner (96px)
 * <QTrackLoader size={48} />               small, e.g. inside a button
 * <QTrackLoader label="Loading queue…" />  with a caption
 * <QTrackLoader fullscreen />              centred over the whole page
 */
export default function QTrackLoader({ size = 96, label, fullscreen = false }: { size?: number; label?: string; fullscreen?: boolean }) {
  const mark = (
    <div className="qt-loader" role="status" aria-live="polite">
      <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
        <g className="qt-spin">
          <circle
            cx="60" cy="60" r="30" fill="none" stroke="var(--qt-ink)" strokeWidth="7"
            strokeLinecap="round" strokeDasharray="154 34.5" transform="rotate(77 60 60)"
          />
          <path
            className="qt-plus" d="M75.8 81.1H86.8M81.3 75.6V86.6" fill="none"
            stroke="var(--qt-accent)" strokeWidth="4.6" strokeLinecap="round"
          />
        </g>
      </svg>
      {label ? <span className="qt-label">{label}</span> : <span className="qt-sr">Loading</span>}
    </div>
  );

  return fullscreen ? <div className="qt-overlay">{mark}</div> : mark;
}
