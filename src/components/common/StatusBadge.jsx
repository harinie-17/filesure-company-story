export function StatusBadge({ tone = 'neutral', icon: Icon, children }) {
  return (
    <span className={`status-badge status-badge--${tone}`}>
      {Icon ? <Icon size={13} aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}
