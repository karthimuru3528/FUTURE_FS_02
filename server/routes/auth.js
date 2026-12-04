
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const User = require('../models/User');
const auth = require('../middleware/auth');

router.post(
  '/login',
  rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }),
  async (req, res) => {
    try {
      const { email = '', password = '' } = req.body;

      const user = await User.findOne({
        email: String(email).toLowerCase().trim()
      });

      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({
          error: 'Wrong email or password'
        });
      }

      const token = jwt.sign(
        { id: user._id, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: '8h' }
      );

      res.json({
        token,
        email: user.email,
        name: user.name || 'Admin'
      });
    } catch (error) {
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

// All routes below require a valid admin login.
router.use(auth);

// Get logged-in admin profile
router.get('/me', async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    res.json({
      name: user.name || 'Admin',
      email: user.email,
      createdAt: user.createdAt
    });
  } catch (error) {
    res.status(500).json({ error: 'Could not load profile' });
  }
});

// Update admin name
router.patch('/profile', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    if (name.length > 60) {
      return res.status(400).json({
        error: 'Name cannot exceed 60 characters'
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    res.json({
      message: 'Profile updated successfully',
      name: user.name,
      email: user.email
    });
  } catch (error) {
    res.status(500).json({ error: 'Could not update profile' });
  }
});

// Change admin password
router.patch('/change-password', async (req, res) => {
  try {
    const { currentPassword = '', newPassword = '' } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: 'Both passwords are required'
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        error: 'New password must contain at least 8 characters'
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!passwordMatches) {
      return res.status(400).json({
        error: 'Current password is incorrect'
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    res.json({
      message: 'Password changed successfully. Please log in again.'
    });
  } catch (error) {
    res.status(500).json({ error: 'Could not change password' });
  }
});

module.exports = router;
