const mongoose = require('mongoose');
const dns = require('dns');

async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  if (uri.startsWith('mongodb+srv://') && process.env.MONGO_DNS_SERVERS) {
    const servers = process.env.MONGO_DNS_SERVERS.split(',').map((server) => server.trim());
    if (servers.some((server) => !server)) {
      throw new Error('MONGO_DNS_SERVERS must be a comma-separated list of DNS server IP addresses');
    }
    dns.setServers(servers);
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = connectDB;
