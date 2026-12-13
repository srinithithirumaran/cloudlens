require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Resource = require('./models/Resource');
const Incident = require('./models/Incident');

const DEMO = { name: 'Demo User', email: 'demo@cloudlens.dev', password: 'Demo@1234', monthlyBudget: 2500 };

const resources = [
  { name: 'web-prod-1', provider: 'aws', type: 'compute', region: 'ap-south-1', monthlyCost: 220, cpuUsage: 58, memoryUsage: 61 },
  { name: 'web-prod-2', provider: 'aws', type: 'compute', region: 'ap-south-1', monthlyCost: 220, cpuUsage: 91, memoryUsage: 78 },
  { name: 'batch-worker-old', provider: 'aws', type: 'compute', region: 'us-east-1', monthlyCost: 310, cpuUsage: 3, memoryUsage: 12 },
  { name: 'staging-api', provider: 'azure', type: 'compute', region: 'centralindia', monthlyCost: 180, cpuUsage: 18, memoryUsage: 25 },
  { name: 'analytics-vm', provider: 'gcp', type: 'compute', region: 'asia-south1', monthlyCost: 260, cpuUsage: 24, memoryUsage: 33 },
  { name: 'orders-db', provider: 'aws', type: 'database', region: 'ap-south-1', monthlyCost: 540, cpuUsage: 47, memoryUsage: 70 },
  { name: 'reporting-db', provider: 'azure', type: 'database', region: 'centralindia', monthlyCost: 390, cpuUsage: 6, memoryUsage: 30 },
  { name: 'media-bucket', provider: 'gcp', type: 'storage', region: 'asia-south1', monthlyCost: 85 },
  { name: 'backup-bucket', provider: 'aws', type: 'storage', region: 'ap-south-1', monthlyCost: 60 },
  { name: 'vol-orphan-01', provider: 'aws', type: 'volume', region: 'us-east-1', monthlyCost: 45, attached: false },
  { name: 'vol-orphan-02', provider: 'gcp', type: 'volume', region: 'asia-south1', monthlyCost: 30, attached: false },
  { name: 'vpn-gateway', provider: 'azure', type: 'network', region: 'centralindia', monthlyCost: 120 },
  { name: 'dev-box', provider: 'gcp', type: 'compute', region: 'asia-south1', monthlyCost: 95, status: 'stopped' },
];

(async () => {
  await connectDB(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cloudlens');
  await User.deleteOne({ email: DEMO.email });
  const user = await User.create(DEMO);
  await Resource.deleteMany({ owner: user._id });
  await Incident.deleteMany({ owner: user._id });

  const created = await Resource.insertMany(resources.map((r) => ({ ...r, owner: user._id })));
  const byName = Object.fromEntries(created.map((r) => [r.name, r._id]));

  await Incident.insertMany([
    { owner: user._id, resource: byName['web-prod-2'], title: 'Sustained high CPU on web-prod-2', kind: 'incident', severity: 'high', notes: 'Traffic spike after campaign launch.' },
    { owner: user._id, resource: byName['orders-db'], title: 'Slow queries on orders-db', kind: 'incident', severity: 'medium', status: 'resolved', resolvedAt: new Date() },
    { owner: user._id, resource: byName['web-prod-1'], title: 'Release v1.4.2 to production', kind: 'deployment', severity: 'low', status: 'resolved', resolvedAt: new Date() },
  ]);

  console.log(`Seeded ${created.length} resources. Login: ${DEMO.email} / ${DEMO.password}`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
