const bcrypt = require('bcrypt');
const User = require('../models/User');
const { signToken } = require('../middleware/auth');

const AVATAR_COLORS = ['#f59e0b', '#38bdf8', '#fb7185', '#34d399', '#a78bfa', '#f97316'];

function setAuthCookie(res, token) {
  res.cookie('td_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

async function register(req, res) {
  try {
    const { name, email, password, homeCity } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      avatarColor,
      homeCity: homeCity ? homeCity.trim() : 'New Delhi, India',
    });

    const token = signToken(user._id);
    setAuthCookie(res, token);

    return res.status(201).json({ token, user: user.toSafeObject() });
  } catch (err) {
    console.error('[Auth] register error:', err.message);
    return res.status(500).json({ message: 'Unable to create account right now.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user._id);
    setAuthCookie(res, token);

    return res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    console.error('[Auth] login error:', err.message);
    return res.status(500).json({ message: 'Unable to sign in right now.' });
  }
}

async function logout(_req, res) {
  res.clearCookie('td_token');
  return res.json({ message: 'Signed out.' });
}

async function me(req, res) {
  return res.json({ user: req.user.toSafeObject() });
}

async function updateProfile(req, res) {
  try {
    const { name, bio, homeCity, avatarColor } = req.body;
    if (name && name.trim().length >= 2) req.user.name = name.trim();
    if (typeof bio === 'string') req.user.bio = bio.trim().slice(0, 180);
    if (typeof homeCity === 'string') req.user.homeCity = homeCity.trim().slice(0, 80);
    if (avatarColor) req.user.avatarColor = avatarColor;
    await req.user.save();
    return res.json({ user: req.user.toSafeObject() });
  } catch (err) {
    return res.status(500).json({ message: 'Could not update profile.' });
  }
}

module.exports = { register, login, logout, me, updateProfile };
