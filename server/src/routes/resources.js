const express = require('express');
const { body } = require('express-validator');
const Resource = require('../models/Resource');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { PROVIDERS, RESOURCE_TYPES, STATUSES } = require('../config/constants');
const { parseCsv, toResourceInput } = require('../services/csv');

const router = express.Router();
router.use(auth);

const FIELDS = ['name', 'provider', 'type', 'region', 'monthlyCost', 'cpuUsage', 'memoryUsage', 'attached', 'status'];
// Whitelist fields so clients can never set owner, _id or timestamps.
const pick = (src) => FIELDS.reduce((acc, k) => (src[k] !== undefined ? { ...acc, [k]: src[k] } : acc), {});
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const rules = [
  body('name')
    .isString()
    .withMessage('Name must be text')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters'),
  body('provider').isIn(PROVIDERS).withMessage(`Provider must be one of: ${PROVIDERS.join(', ')}`),
  body('type').isIn(RESOURCE_TYPES).withMessage(`Type must be one of: ${RESOURCE_TYPES.join(', ')}`),
  body('region')
    .isString()
    .withMessage('Region must be text')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Region is required'),
  body('monthlyCost').isFloat({ min: 0 }).withMessage('Monthly cost must be zero or more'),
  body('cpuUsage').optional({ nullable: true }).isFloat({ min: 0, max: 100 }).withMessage('CPU usage must be 0 to 100'),
  body('memoryUsage').optional({ nullable: true }).isFloat({ min: 0, max: 100 }).withMessage('Memory usage must be 0 to 100'),
  body('attached').optional().isBoolean().withMessage('Attached must be true or false'),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
];

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = { owner: req.user._id };
    if (PROVIDERS.includes(req.query.provider)) filter.provider = req.query.provider;
    if (RESOURCE_TYPES.includes(req.query.type)) filter.type = req.query.type;
    if (req.query.q) filter.name = new RegExp(escapeRegex(String(req.query.q)), 'i');
    const resources = await Resource.find(filter).sort({ createdAt: -1 });
    res.json({ resources });
  })
);

router.post(
  '/',
  rules,
  validate,
  asyncHandler(async (req, res) => {
    const resource = await Resource.create({ ...pick(req.body), owner: req.user._id });
    res.status(201).json({ resource });
  })
);

// Declared before '/:id' so "import" is not treated as an id.
router.post(
  '/import',
  [body('csv').isString().notEmpty().withMessage('csv text is required')],
  validate,
  asyncHandler(async (req, res) => {
    const rows = parseCsv(req.body.csv);
    const valid = [];
    const errors = [];

    for (const row of rows) {
      if (row.attached !== undefined && row.attached !== '' && !['true', 'false'].includes(row.attached.toLowerCase())) {
        errors.push({ line: row.line, message: 'Attached must be true or false' });
        continue;
      }

      const doc = new Resource({ ...toResourceInput(row), owner: req.user._id });
      try {
        await doc.validate();
        valid.push(doc);
      } catch (e) {
        const message = Object.values(e.errors || {}).map((x) => x.message).join('; ') || e.message;
        errors.push({ line: row.line, message });
      }
    }

    if (valid.length) await Resource.insertMany(valid);
    res.status(201).json({ imported: valid.length, errors });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const resource = await Resource.findOne({ _id: req.params.id, owner: req.user._id });
    if (!resource) throw new ApiError(404, 'Resource not found');
    res.json({ resource });
  })
);

router.put(
  '/:id',
  rules,
  validate,
  asyncHandler(async (req, res) => {
    const resource = await Resource.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, pick(req.body), {
      new: true,
      runValidators: true,
    });
    if (!resource) throw new ApiError(404, 'Resource not found');
    res.json({ resource });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const resource = await Resource.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!resource) throw new ApiError(404, 'Resource not found');
    res.status(204).end();
  })
);

module.exports = router;
