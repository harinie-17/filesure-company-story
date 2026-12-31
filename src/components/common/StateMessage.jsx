import { AlertTriangle, Database, Loader2, RefreshCw } from 'lucide-react';

export function StateMessage({ variant = 'loading', title, description, details = [], onRetry }) {
  const Icon =
    variant === 'error' ? AlertTriangle : variant === 'empty' ? Database : Loader2;

  return (
    <section
      className="card card--elevated empty-state"
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <Icon
        size={32}
        color={
          variant === 'error'
            ? 'var(--color-negative)'
            : variant === 'empty'
              ? 'var(--color-warning)'
              : 'var(--color-primary)'
        }
        aria-hidden="true"
      />
      <h1 style={{ fontSize: '1.25rem' }}>{title}</h1>
      <p style={{ maxWidth: '58ch' }}>{description}</p>

      {details.length > 0 ? (
        <ul
          style={{
            textAlign: 'left',
            margin: 0,
            paddingLeft: '1.25rem',
            color: 'var(--color-negative)',
            fontSize: '0.875rem',
          }}
        >
          {details.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      ) : null}

      {onRetry ? (
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" />
          Reload Dataset
        </button>
      ) : null}
    </section>
  );
}
