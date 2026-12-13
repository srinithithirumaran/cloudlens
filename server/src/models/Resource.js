const mongoose = require('mongoose');
const { PROVIDERS, RESOURCE_TYPES, STATUSES } = require('../config/constants');

const resourceSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 100 },
    provider: { type: String, enum: PROVIDERS, required: [true, 'Provider is required'] },
    type: { type: String, enum: RESOURCE_TYPES, required: [true, 'Type is required'] },
    region: { type: String, required: [true, 'Region is required'], trim: true },
    monthlyCost: { type: Number, required: [true, 'Monthly cost is required'], min: [0, 'Cost cannot be negative'] },
    cpuUsage: { type: Number, min: 0, max: 100, default: null },
    memoryUsage: { type: Number, min: 0, max: 100, default: null },
    attached: { type: Boolean, default: true },
    status: { type: String, enum: STATUSES, default: 'running' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Resource', resourceSchema);
