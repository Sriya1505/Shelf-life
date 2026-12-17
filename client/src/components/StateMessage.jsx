export function Loading({ label = 'Loading' }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <div className="loading-line" />
      <p className="muted small">{label}…</p>
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="state">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state state--error" role="alert">
      <h2>That didn’t load</h2>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
