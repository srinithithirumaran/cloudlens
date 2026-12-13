import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { ErrorNote, Field } from '../components.jsx';

export default function Login({ sessionError, onRetry }) {
  const { authenticate } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await authenticate(mode, mode === 'login' ? { email: form.email, password: form.password } : form);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-screen">
      <form className="panel auth" onSubmit={submit}>
        <h1>CloudLens</h1>
        <p className="muted">See what your cloud spend is wasting, across AWS, Azure and GCP.</p>
        {mode === 'register' && (
          <Field label="Name"><input value={form.name} onChange={set('name')} required /></Field>
        )}
        <Field label="Email"><input type="email" value={form.email} onChange={set('email')} required /></Field>
        <Field label="Password">
          <input type="password" value={form.password} onChange={set('password')} minLength={mode === 'register' ? 8 : undefined} required />
        </Field>
        <ErrorNote error={sessionError} />
        <ErrorNote error={error} />
        {sessionError && <button type="button" className="link" onClick={onRetry}>Retry session check</button>}
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
        <p className="muted small">Demo account after seeding: demo@cloudlens.dev / Demo@1234</p>
      </form>
    </div>
  );
}
