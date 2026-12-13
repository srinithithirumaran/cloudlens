const express = require('express');
const { body } = require('express-validator');
const Incident = require('../models/Incident');
const Resource = require('../models/Resource');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { SEVERITIES, KINDS } = require('../config/constants');

const router = express.Router();
router.use(auth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { owner: req.user._id };
    if (['open', 'resolved'].includes(req.query.status)) filter.status = req.query.status;
    const incidents = await Incident.find(filter).populate('resource', 'name provider').sort({ createdAt: -1 });
    res.json({ incidents });
  })
);

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 140 }),
    body('kind').optional().isIn(KINDS).withMessage(`Kind must be one of: ${KINDS.join(', ')}`),
    body('severity').optional().isIn(SEVERITIES).withMessage(`Severity must be one of: ${SEVERITIES.join(', ')}`),
    body('notes').optional().isLength({ max: 1000 }),
    body('resource').optional({ nullable: true, values: 'falsy' }).isMongoId().withMessage('Resource id is invalid'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { title, kind, severity, notes, resource } = req.body;
    if (resource) {
      const owned = await Resource.exists({ _id: resource, owner: req.user._id });
      if (!owned) throw new ApiError(404, 'Resource not found');
    }
    const incident = await Incident.create({ title, kind, severity, notes, resource: resource || null, owner: req.user._id });
    res.status(201).json({ incident });
  })
);

router.patch(
  '/:id/resolve',
  asyncHandler(async (req, res) => {
    const incident = await Incident.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { status: 'resolved', resolvedAt: new Date() },
      { new: true }
    );
    if (!incident) throw new ApiError(404, 'Incident not found');
    res.json({ incident });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const incident = await Incident.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!incident) throw new ApiError(404, 'Incident not found');
    res.status(204).end();
  })
);

module.exports = router;
