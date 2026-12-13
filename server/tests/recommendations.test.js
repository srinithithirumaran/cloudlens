const { analyze, summarize } = require('../src/services/recommendations');

const make = (over) => ({
  _id: Math.random().toString(16).slice(2),
  name: 'res',
  provider: 'aws',
  type: 'compute',
  monthlyCost: 100,
  cpuUsage: 50,
  memoryUsage: 50,
  attached: true,
  status: 'running',
  ...over,
});

describe('analyze', () => {
  test('flags an idle server and counts its full cost as savings', () => {
    const recs = analyze([make({ cpuUsage: 4 })]);
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({ rule: 'idle', severity: 'high', monthlySavings: 100 });
  });

  test('flags an overloaded server as a reliability risk with no savings', () => {
    const recs = analyze([make({ cpuUsage: 93 })]);
    expect(recs[0]).toMatchObject({ rule: 'overloaded', monthlySavings: 0 });
  });

  test('flags an oversized server and estimates half the cost as savings', () => {
    const recs = analyze([make({ cpuUsage: 20, memoryUsage: 30 })]);
    expect(recs[0]).toMatchObject({ rule: 'oversized', monthlySavings: 50 });
  });

  test('does not flag a healthy server', () => {
    expect(analyze([make({ cpuUsage: 55, memoryUsage: 60 })])).toHaveLength(0);
  });

  test('uses strict CPU thresholds without changing the input', () => {
    const resources = [make({ cpuUsage: 10 }), make({ cpuUsage: 85 })];
    const original = JSON.parse(JSON.stringify(resources));

    expect(analyze(resources)).toHaveLength(0);
    expect(resources).toEqual(original);
  });

  test('flags an unattached volume', () => {
    const recs = analyze([make({ type: 'volume', attached: false, monthlyCost: 40, cpuUsage: null })]);
    expect(recs[0]).toMatchObject({ rule: 'unattached-volume', monthlySavings: 40 });
  });

  test('ignores stopped servers', () => {
    expect(analyze([make({ cpuUsage: 1, status: 'stopped' })])).toHaveLength(0);
  });

  test('adds a critical alert when spend exceeds the budget', () => {
    const recs = analyze([make({ monthlyCost: 300 })], 200);
    expect(recs.find((r) => r.rule === 'over-budget')).toMatchObject({ severity: 'critical', monthlySavings: 0 });
  });

  test('sorts the biggest savings first', () => {
    const recs = analyze([make({ cpuUsage: 20, memoryUsage: 20, monthlyCost: 100 }), make({ cpuUsage: 2, monthlyCost: 400 })]);
    expect(recs[0].monthlySavings).toBe(400);
  });
});

describe('summarize', () => {
  test('totals cost and savings and groups spend by provider', () => {
    const s = summarize([make({ cpuUsage: 2, monthlyCost: 100 }), make({ provider: 'gcp', monthlyCost: 50 })], 0);
    expect(s.totalCost).toBe(150);
    expect(s.potentialSavings).toBe(100);
    expect(s.byProvider.find((p) => p.provider === 'gcp').cost).toBe(50);
    expect(s.overBudget).toBe(false);
  });
});
