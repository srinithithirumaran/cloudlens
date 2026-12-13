// Small shared UI pieces.
export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <div className="error" role="alert">
      <strong>{error.message}</strong>
      {error.details?.length > 0 && (
        <ul>
          {error.details.map((d, i) => (
            <li key={i}>{d.line ? `Line ${d.line}: ` : d.field ? `${d.field}: ` : ''}{d.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export const Tag = ({ tone, children }) => <span className={`tag tag-${tone}`}>{children}</span>;

export const Loading = () => <p className="muted">Loading…</p>;
