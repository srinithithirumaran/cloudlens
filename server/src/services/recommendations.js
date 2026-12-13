const { PROVIDERS } = require('../config/constants');

const round = (n) => Math.round(n * 100) / 100;
const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

// Thresholds live in one place so they are easy to explain and tune.
const RULES = {
  IDLE_CPU: 10, // below this, a running server/database is considered idle
  OVERLOAD_CPU: 85, // above this, we flag a reliability risk
  OVERSIZED_CPU: 30, // low CPU and low memory suggests a smaller size
  OVERSIZED_MEMORY: 40,
  OVERSIZED_SAVINGS_RATIO: 0.5, // assume a right-sized instance costs about half
};

/**
 * Pure function: resources in, recommendations out. No database access,
 * which keeps it trivial to unit test.
 */
function analyze(resources, monthlyBudget = 0) {
  const recs = [];

  for (const r of resources) {
    const base = { resourceId: String(r._id), resourceName: r.name, provider: r.provider };

    if (r.type === 'volume' && r.attached === false) {
      recs.push({
        ...base,
        rule: 'unattached-volume',
        severity: 'medium',
        message: 'Volume is not attached to anything. Snapshot it if needed, then delete it.',
        monthlySavings: round(r.monthlyCost),
      });
      continue;
    }

    if (r.status !== 'running') continue;
    if (!['compute', 'database'].includes(r.type) || r.cpuUsage == null) continue;

    if (r.cpuUsage < RULES.IDLE_CPU) {
      recs.push({
        ...base,
        rule: 'idle',
        severity: 'high',
        message: `CPU averages ${r.cpuUsage}%. Stop or terminate it if nothing depends on it.`,
        monthlySavings: round(r.monthlyCost),
      });
    } else if (r.cpuUsage > RULES.OVERLOAD_CPU) {
      recs.push({
        ...base,
        rule: 'overloaded',
        severity: 'high',
        message: `CPU averages ${r.cpuUsage}%. Scale up or add capacity before it causes an outage.`,
        monthlySavings: 0,
      });
    } else if (
      r.cpuUsage < RULES.OVERSIZED_CPU &&
      (r.memoryUsage == null || r.memoryUsage < RULES.OVERSIZED_MEMORY)
    ) {
      recs.push({
        ...base,
        rule: 'oversized',
        severity: 'medium',
        message: `CPU ${r.cpuUsage}% and memory ${r.memoryUsage ?? 'unknown'}%. A smaller size would fit.`,
        monthlySavings: round(r.monthlyCost * RULES.OVERSIZED_SAVINGS_RATIO),
      });
    }
  }

  const total = resources.reduce((sum, r) => sum + r.monthlyCost, 0);
  if (monthlyBudget > 0 && total > monthlyBudget) {
    recs.push({
      resourceId: null,
      resourceName: 'Monthly budget',
      provider: null,
      rule: 'over-budget',
      severity: 'critical',
      message: `Spend of ${money(total)} is ${money(total - monthlyBudget)} over your ${money(monthlyBudget)} budget.`,
      monthlySavings: 0,
    });
  }

  return recs.sort((a, b) => b.monthlySavings - a.monthlySavings);
}

function summarize(resources, monthlyBudget = 0) {
  const recommendations = analyze(resources, monthlyBudget);
  const totalCost = round(resources.reduce((s, r) => s + r.monthlyCost, 0));
  const potentialSavings = round(recommendations.reduce((s, r) => s + r.monthlySavings, 0));
  const byProvider = PROVIDERS.map((provider) => {
    const items = resources.filter((r) => r.provider === provider);
    return { provider, count: items.length, cost: round(items.reduce((s, r) => s + r.monthlyCost, 0)) };
  });

  return {
    totalCost,
    potentialSavings,
    resourceCount: resources.length,
    monthlyBudget,
    overBudget: monthlyBudget > 0 && totalCost > monthlyBudget,
    byProvider,
    recommendations,
  };
}

module.exports = { analyze, summarize, RULES };
