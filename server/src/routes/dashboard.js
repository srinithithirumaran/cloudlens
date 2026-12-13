const express = require('express');
const Resource = require('../models/Resource');
const Incident = require('../models/Incident');
const auth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { summarize } = require('../services/recommendations');

const router = express.Router();
router.use(auth);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const resources = await Resource.find({ owner: req.user._id }).lean();
    const openIncidents = await Incident.countDocuments({ owner: req.user._id, kind: 'incident', status: 'open' });
    res.json({ ...summarize(resources, req.user.monthlyBudget), openIncidents });
  })
);

module.exports = router;
