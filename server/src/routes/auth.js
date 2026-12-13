const express = require('express');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const router = express.Router();
const signToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 60 }),
    body('email').trim().isEmail().withMessage('A valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    const user = await User.create({ name, email, password });
    res.status(201).json({ token: signToken(user), user });
  })
);

router.post(
  '/login',
  [body('email').trim().isEmail().withMessage('A valid email is required'), body('password').notEmpty().withMessage('Password is required')],
  validate,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+password');
    // Same message for unknown email and wrong password, so accounts cannot be probed.
    if (!user || !(await user.matchesPassword(req.body.password))) {
      throw new ApiError(401, 'Incorrect email or password');
    }
    res.json({ token: signToken(user), user });
  })
);

router.get('/me', auth, (req, res) => res.json({ user: req.user }));

router.put(
  '/me',
  auth,
  [body('monthlyBudget').isFloat({ min: 0 }).withMessage('Budget must be zero or more')],
  validate,
  asyncHandler(async (req, res) => {
    req.user.monthlyBudget = Number(req.body.monthlyBudget);
    await req.user.save();
    res.json({ user: req.user });
  })
);

module.exports = router;
