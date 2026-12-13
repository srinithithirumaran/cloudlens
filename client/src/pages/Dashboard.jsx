import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorNote, Loading, Tag } from '../components.jsx';

const TONE = { critical: 'danger', high: 'danger', medium: 'warn', low: 'calm' };
const PROVIDER = { aws: 'AWS', azure: 'Azure', gcp: 'GCP' };

export default function Dashboard() {
  const { user, setUser } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [budget, setBudget] = useState(user.monthlyBudget || 0);

  const load = useCallback(() => {
    api.get('/dashboard/summary').then(setData).catch(setError);
  }, []);
  useEffect(load, [load]);

  async function saveBudget(e) {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.put('/auth/me', { monthlyBudget: Number(budget) });
      setUser(res.user);
      load();
    } catch (err) {
      setError(err);
    }
  }

  if (error && !data) return <ErrorNote error={error} />;
  if (!data) return <Loading />;

  if (data.resourceCount === 0) {
    return (
      <>
        <h2>Dashboard</h2>
        <div className="panel empty">
          <p>No resources yet. Add your first one, or import a CSV billing export.</p>
          <Link className="btn" to="/resources">Go to Resources</Link>
        </div>
      </>
    );
  }

  const wastePct = data.totalCost ? Math.min(100, (data.potentialSavings / data.totalCost) * 100) : 0;
  const maxProvider = Math.max(...data.byProvider.map((p) => p.cost), 1);

  return (
    <>
      <h2>Dashboard</h2>
      <ErrorNote error={error} />

      <section className="panel leak">
        <p className="leak-line">
          You spend <strong>{money(data.totalCost)}</strong> a month. About <strong className="amber">{money(data.potentialSavings)}</strong> of it is recoverable.
        </p>
        <div className="leak-bar" role="img" aria-label={`${wastePct.toFixed(0)} percent of spend is recoverable`}>
          <div className="leak-healthy" style={{ width: `${100 - wastePct}%` }} />
          <div className="leak-waste" style={{ width: `${wastePct}%` }} />
        </div>
        <div className="leak-legend">
          <span><i className="dot dot-healthy" /> Working as intended</span>
          <span><i className="dot dot-waste" /> Recoverable ({wastePct.toFixed(0)}%)</span>
        </div>
      </section>

      <div className="grid">
        <section className="panel">
          <h3>Spend by provider</h3>
          {data.byProvider.map((p) => (
            <div className="bar-row" key={p.provider}>
              <span className="bar-label">{PROVIDER[p.provider]}</span>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${(p.cost / maxProvider) * 100}%` }} /></div>
              <span className="bar-value">{money(p.cost)}</span>
            </div>
          ))}
        </section>

        <section className="panel">
          <h3>Budget and incidents</h3>
          <form className="inline-form" onSubmit={saveBudget}>
            <label className="field">
              <span>Monthly budget (USD, 0 turns it off)</span>
              <input type="number" min="0" step="1" value={budget} onChange={(e) => setBudget(e.target.value)} />
            </label>
            <button className="btn btn-quiet">Save budget</button>
          </form>
          <p className="stat">
            {data.overBudget ? <Tag tone="danger">Over budget</Tag> : data.monthlyBudget > 0 ? <Tag tone="calm">Within budget</Tag> : null}
          </p>
          <p>
            <Link to="/incidents">{data.openIncidents} open incident{data.openIncidents === 1 ? '' : 's'}</Link>
          </p>
        </section>
      </div>

      <section className="panel">
        <h3>What to fix first</h3>
        {data.recommendations.length === 0 ? (
          <p className="muted">Nothing to fix. Your resources look healthy.</p>
        ) : (
          <ul className="recs">
            {data.recommendations.map((r, i) => (
              <li key={`${r.resourceId}-${r.rule}-${i}`}>
                <div>
                  <Tag tone={TONE[r.severity]}>{r.severity}</Tag> <strong>{r.resourceName}</strong>
                  {r.provider && <span className="muted"> on {PROVIDER[r.provider]}</span>}
                  <p>{r.message}</p>
                </div>
                {r.monthlySavings > 0 && <div className="save">Save {money(r.monthlySavings)}/mo</div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
