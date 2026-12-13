const mongoose = require('mongoose');
const { SEVERITIES, KINDS } = require('../config/constants');

const incidentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource', default: null },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 140 },
    kind: { type: String, enum: KINDS, default: 'incident' },
    severity: { type: String, enum: SEVERITIES, default: 'low' },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Incident', incidentSchema);
