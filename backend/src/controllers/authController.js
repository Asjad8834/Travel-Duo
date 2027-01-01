const crypto = require('crypto');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const { signToken } = require('../middleware/auth');
const { sendPassportOtpEmail } = require('../utils/mailer');

const AVATAR_COLORS = ['#f59e0b', '#38bdf8', '#fb7185', '#34d399', '#a78bfa', '#f97316'];
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_COOLDOWN_MS = 30 * 1000; // 30 seconds between resends
const MAX_OTP_ATTEMPTS = 5;

function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('td_token', token, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

async function issueAndEmailOtp(user) {
  const otp = generateOtp();
  user.otpHash = hashOtp(otp);
  user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date();
  await user.save();

  await sendPassportOtpEmail({
    to: user.email,
    name: user.name,
    otp,
    homeCity: user.homeCity,
  });
}

async function register(req, res) {
  try {
    const { name, email, password, homeCity } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });

    if (existing && existing.isVerified) {
      return res.status(409).json({ message: 'An account with this email already exists. Please sign in.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    let user;

    if (existing && !existing.isVerified) {
      // Refresh unverified pending account and send fresh OTP
      existing.name = name.trim();
      existing.passwordHash = passwordHash;
      if (homeCity) existing.homeCity = homeCity.trim();
      user = existing;
    } else {
      const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      user = new User({
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        avatarColor,
        homeCity: homeCity ? homeCity.trim() : 'New Delhi, India',
        isVerified: false,
      });
    }

    try {
      await issueAndEmailOtp(user);
    } catch (mailErr) {
      console.error('[Mail] Resend OTP error:', mailErr.message);
      return res.status(502).json({
        message: `Could not send verification email: ${mailErr.message}`,
      });
    }

    return res.status(201).json({
      requiresVerification: true,
      email: user.email,
      name: user.name,
      cooldownSec: 30,
      message: 'Passport verification code sent to your email!',
    });
  } catch (err) {
    console.error('[Auth] register error:', err.message);
    return res.status(500).json({ message: 'Unable to create account right now.' });
  }
}

async function verifyOtp(req, res) {
  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and 6-digit verification code are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanOtp = String(otp).replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit code.' });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ message: 'Account not found. Please sign up first.' });
    }

    if (user.isVerified) {
      const token = signToken(user._id);
      setAuthCookie(res, token);
      return res.json({ token, user: user.toSafeObject() });
    }

    if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
      return res.status(400).json({ message: 'This verification code has expired. Please request a new one.' });
    }

    if ((user.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        message: 'Too many incorrect attempts. Please click Resend Code to get a fresh Passport OTP.',
      });
    }

    if (hashOtp(cleanOtp) !== user.otpHash) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      const left = Math.max(0, MAX_OTP_ATTEMPTS - user.otpAttempts);
      return res.status(400).json({
        message: left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} remaining.` : 'Too many incorrect attempts. Request a new code.',
      });
    }

    user.isVerified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    await user.save();

    const token = signToken(user._id);
    setAuthCookie(res, token);

    return res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    console.error('[Auth] verifyOtp error:', err.message);
    return res.status(500).json({ message: 'Could not verify code right now.' });
  }
}

async function resendOtp(req, res) {
  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'No pending account found for this email.' });
    }
    if (user.isVerified) {
      return res.status(400).json({ message: 'This email is already verified. You can sign in.' });
    }

    if (user.otpLastSentAt) {
      const elapsed = Date.now() - user.otpLastSentAt.getTime();
      if (elapsed < OTP_COOLDOWN_MS) {
        const retryAfterSec = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          message: `Please wait ${retryAfterSec}s before requesting another code.`,
          retryAfterSec,
        });
      }
    }

    try {
      await issueAndEmailOtp(user);
    } catch (mailErr) {
      console.error('[Mail] Resend OTP error:', mailErr.message);
      return res.status(502).json({
        message: `Could not send verification email: ${mailErr.message}`,
      });
    }

    return res.json({
      message: 'A fresh Passport verification code has been sent to your email.',
      cooldownSec: 30,
    });
  } catch (err) {
    console.error('[Auth] resendOtp error:', err.message);
    return res.status(500).json({ message: 'Could not resend code right now.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body || {};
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

    if (user.isBanned) {
      return res.status(403).json({ message: 'This account has been suspended by an administrator.' });
    }

    if (!user.isVerified) {
      // Automatically dispatch a fresh OTP if cooldown passed or none active
      const canSend =
        !user.otpLastSentAt || Date.now() - user.otpLastSentAt.getTime() >= OTP_COOLDOWN_MS;
      if (canSend) {
        try {
          await issueAndEmailOtp(user);
        } catch (mailErr) {
          console.error('[Mail] Login OTP error:', mailErr.message);
        }
      }
      return res.status(403).json({
        requiresVerification: true,
        email: user.email,
        name: user.name,
        message: 'Please verify your email with the 6-digit Passport OTP sent to your inbox.',
      });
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
  } catch {
    return res.status(500).json({ message: 'Could not update profile.' });
  }
}

module.exports = { register, verifyOtp, resendOtp, login, logout, me, updateProfile };
