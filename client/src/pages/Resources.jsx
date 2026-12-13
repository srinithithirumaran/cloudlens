import { useCallback, useEffect, useState } from 'react';
import { api, money } from '../api.js';
import { ErrorNote, Field, Loading, Tag } from '../components.jsx';

const EMPTY = { name: '', provider: 'aws', type: 'compute', region: '', monthlyCost: '', cpuUsage: '', memoryUsage: '', attached: true, status: 'running' };
const SAMPLE_CSV = 'name,provider,type,region,monthlyCost,cpuUsage,memoryUsage\nweb-1,aws,compute,ap-south-1,220,58,61\nold-vm,azure,compute,centralindia,150,4,10';

// Empty inputs become null so the API treats them as "unknown", not zero.
const toNumberOrNull = (v) => (v === '' || v === null ? null : Number(v));

export default function Resources() {
  const [resources, setResources] = useState(null);
  const [filters, setFilters] = useState({ q: '', provider: '' });
  const [form, setForm] = useState(null); // null = closed, otherwise the draft
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState(null);
  const [csv, setCsv] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.provider) params.set('provider', filters.provider);
    api.get(`/resources?${params}`).then((d) => setResources(d.resources)).catch(setError);
  }, [filters]);
  useEffect(load, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  function openForm(resource) {
    setError(null);
    setEditingId(resource?._id || null);
    setForm(resource ? { ...EMPTY, ...resource, cpuUsage: resource.cpuUsage ?? '', memoryUsage: resource.memoryUsage ?? '' } : EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    setError(null);
    const payload = {
      name: form.name,
      provider: form.provider,
      type: form.type,
      region: form.region,
      monthlyCost: Number(form.monthlyCost),
      cpuUsage: toNumberOrNull(form.cpuUsage),
      memoryUsage: toNumberOrNull(form.memoryUsage),
      attached: form.attached,
      status: form.status,
    };
    try {
      if (editingId) await api.put(`/resources/${editingId}`, payload);
      else await api.post('/resources', payload);
      setForm(null);
      load();
    } catch (err) {
      setError(err);
    }
  }

  async function remove(r) {
    if (!window.confirm(`Delete ${r.name}? This cannot be undone.`)) return;
    try {
      await api.del(`/resources/${r._id}`);
      load();
    } catch (err) {
      setError(err);
    }
  }

  async function importCsv(e) {
    e.preventDefault();
    setError(null);
    setImportResult(null);
    try {
      const res = await api.post('/resources/import', { csv });
      setImportResult(res);
      if (res.imported) load();
    } catch (err) {
      setError(err);
    }
  }

  function readFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result));
    reader.readAsText(file);
  }

  return (
    <>
      <div className="page-head">
        <h2>Resources</h2>
        <div className="actions">
          <button className="btn btn-quiet" onClick={() => { setShowImport(!showImport); setImportResult(null); }}>Import CSV</button>
          <button className="btn" onClick={() => openForm(null)}>Add resource</button>
        </div>
      </div>

      <ErrorNote error={error} />

      {showImport && (
        <form className="panel" onSubmit={importCsv}>
          <h3>Import from CSV</h3>
          <p className="muted small">Required columns: name, provider, type, region, monthlyCost. Optional: cpuUsage, memoryUsage, attached, status. Max 500 rows, no quoted commas.</p>
          <input type="file" accept=".csv,text/csv" onChange={readFile} />
          <textarea rows="5" value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={SAMPLE_CSV} required />
          <div className="actions">
            <button className="btn">Import</button>
            <button type="button" className="btn btn-quiet" onClick={() => setCsv(SAMPLE_CSV)}>Use sample</button>
          </div>
          {importResult && (
            <div className="result">
              <strong>Imported {importResult.imported} resource{importResult.imported === 1 ? '' : 's'}.</strong>
              {importResult.errors.length > 0 && <ErrorNote error={{ message: `${importResult.errors.length} row(s) skipped`, details: importResult.errors }} />}
            </div>
          )}
        </form>
      )}

      {form && (
        <form className="panel" onSubmit={save}>
          <h3>{editingId ? 'Edit resource' : 'Add resource'}</h3>
          <div className="form-grid">
            <Field label="Name"><input value={form.name} onChange={set('name')} required /></Field>
            <Field label="Provider">
              <select value={form.provider} onChange={set('provider')}>
                <option value="aws">AWS</option><option value="azure">Azure</option><option value="gcp">GCP</option>
              </select>
            </Field>
            <Field label="Type">
              <select value={form.type} onChange={set('type')}>
                {['compute', 'database', 'storage', 'volume', 'network'].map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Region"><input value={form.region} onChange={set('region')} required /></Field>
            <Field label="Monthly cost (USD)"><input type="number" min="0" step="0.01" value={form.monthlyCost} onChange={set('monthlyCost')} required /></Field>
            <Field label="CPU usage % (optional)"><input type="number" min="0" max="100" value={form.cpuUsage} onChange={set('cpuUsage')} /></Field>
            <Field label="Memory usage % (optional)"><input type="number" min="0" max="100" value={form.memoryUsage} onChange={set('memoryUsage')} /></Field>
            <Field label="Status">
              <select value={form.status} onChange={set('status')}><option>running</option><option>stopped</option></select>
            </Field>
            <label className="check"><input type="checkbox" checked={form.attached} onChange={set('attached')} /> Attached to a server</label>
          </div>
          <div className="actions">
            <button className="btn">{editingId ? 'Save changes' : 'Add resource'}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="filters">
        <input placeholder="Search by name" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        <select value={filters.provider} onChange={(e) => setFilters({ ...filters, provider: e.target.value })}>
          <option value="">All providers</option><option value="aws">AWS</option><option value="azure">Azure</option><option value="gcp">GCP</option>
        </select>
      </div>

      {!resources ? <Loading /> : resources.length === 0 ? (
        <div className="panel empty"><p>No resources match. Add one or import a CSV.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>Provider</th><th>Type</th><th>Region</th><th>Cost/mo</th><th>CPU</th><th>Memory</th><th>State</th><th /></tr>
            </thead>
            <tbody>
              {resources.map((r) => (
                <tr key={r._id}>
                  <td data-label="Name">{r.name}</td>
                  <td data-label="Provider">{r.provider.toUpperCase()}</td>
                  <td data-label="Type">{r.type}</td>
                  <td data-label="Region">{r.region}</td>
                  <td data-label="Cost/mo">{money(r.monthlyCost)}</td>
                  <td data-label="CPU">{r.cpuUsage ?? '–'}{r.cpuUsage != null && '%'}</td>
                  <td data-label="Memory">{r.memoryUsage ?? '–'}{r.memoryUsage != null && '%'}</td>
                  <td data-label="State">
                    <Tag tone={r.status === 'running' ? 'calm' : 'warn'}>{r.status}</Tag>
                    {r.type === 'volume' && !r.attached && <Tag tone="danger">unattached</Tag>}
                  </td>
                  <td className="row-actions">
                    <button className="link" onClick={() => openForm(r)}>Edit</button>
                    <button className="link danger-link" onClick={() => remove(r)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
