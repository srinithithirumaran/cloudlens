import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { ErrorNote, Field, Loading, Tag } from '../components.jsx';

const EMPTY = { title: '', kind: 'incident', severity: 'low', resource: '', notes: '' };
const TONE = { critical: 'danger', high: 'danger', medium: 'warn', low: 'calm' };

export default function Incidents() {
  const [incidents, setIncidents] = useState(null);
  const [resources, setResources] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    api.get('/incidents').then((d) => setIncidents(d.incidents)).catch(setError);
  }, []);

  useEffect(() => {
    load();
    api.get('/resources').then((d) => setResources(d.resources)).catch(setError);
  }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function create(e) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/incidents', { ...form, resource: form.resource || null });
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err);
    }
  }

  async function act(fn) {
    setError(null);
    try {
      await fn();
      load();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <h2>Incidents and deployments</h2>
      <ErrorNote error={error} />

      <form className="panel" onSubmit={create}>
        <h3>Log an entry</h3>
        <div className="form-grid">
          <Field label="Title"><input value={form.title} onChange={set('title')} required /></Field>
          <Field label="Kind">
            <select value={form.kind} onChange={set('kind')}><option value="incident">Incident</option><option value="deployment">Deployment</option></select>
          </Field>
          <Field label="Severity">
            <select value={form.severity} onChange={set('severity')}>{['low', 'medium', 'high', 'critical'].map((s) => <option key={s}>{s}</option>)}</select>
          </Field>
          <Field label="Resource (optional)">
            <select value={form.resource} onChange={set('resource')}>
              <option value="">None</option>
              {resources.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Notes"><textarea rows="2" value={form.notes} onChange={set('notes')} maxLength={1000} /></Field>
        <button className="btn">Add entry</button>
      </form>

      {!incidents ? <Loading /> : incidents.length === 0 ? (
        <div className="panel empty"><p>Nothing logged yet. Record an outage or a release above.</p></div>
      ) : (
        <ul className="panel log">
          {incidents.map((i) => (
            <li key={i._id}>
              <div>
                <Tag tone={TONE[i.severity]}>{i.severity}</Tag> <Tag tone="calm">{i.kind}</Tag>{' '}
                <strong className={i.status === 'resolved' ? 'struck' : ''}>{i.title}</strong>
                {i.resource && <span className="muted"> on {i.resource.name}</span>}
                {i.notes && <p>{i.notes}</p>}
                <p className="muted small">{new Date(i.createdAt).toLocaleString()}{i.status === 'resolved' && ' · resolved'}</p>
              </div>
              <div className="row-actions">
                {i.status === 'open' && <button className="link" onClick={() => act(() => api.patch(`/incidents/${i._id}/resolve`))}>Resolve</button>}
                <button className="link danger-link" onClick={() => act(() => api.del(`/incidents/${i._id}`))}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
