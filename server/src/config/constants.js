module.exports = {
  PROVIDERS: ['aws', 'azure', 'gcp'],
  RESOURCE_TYPES: ['compute', 'database', 'storage', 'volume', 'network'],
  STATUSES: ['running', 'stopped'],
  SEVERITIES: ['low', 'medium', 'high', 'critical'],
  KINDS: ['incident', 'deployment'],
};
