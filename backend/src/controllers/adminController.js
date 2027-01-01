const bcrypt = require('bcrypt');
const User = require('../models/User');
const Trip = require('../models/Trip');
const NotificationLog = require('../models/NotificationLog');
const { getDBStatus } = require('../config/db');
const { signToken, getConfiguredAdminEmail, isStrictAdminUser } = require('../middleware/auth');
const { sendAdminNoticeEmail } = require('../utils/mailer');

function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('td_token', token, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

async function adminLogin(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Admin email and password are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const configuredAdmin = getConfiguredAdminEmail();

    if (!configuredAdmin || cleanEmail !== configuredAdmin) {
      return res.status(403).json({ message: 'Invalid administrator credentials.' });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user || !isStrictAdminUser(user)) {
      return res.status(403).json({ message: 'Invalid administrator credentials.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(403).json({ message: 'Invalid administrator credentials.' });
    }

    const token = signToken(user._id);
    setAuthCookie(res, token);

    return res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    console.error('[Admin] login error:', err.message);
    return res.status(500).json({ message: 'Unable to authenticate administrator.' });
  }
}

async function getOverview(_req, res) {
  try {
    const [
      totalUsers,
      verifiedUsers,
      bannedUsers,
      totalTrips,
      publicTrips,
      featuredTrips,
      allTrips,
      recentUsers,
      recentTrips,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isVerified: true }),
      User.countDocuments({ isBanned: true }),
      Trip.countDocuments(),
      Trip.countDocuments({ isPublic: true }),
      Trip.countDocuments({ isFeatured: true }),
      Trip.find({}, 'stats views likes legs.mode legs.distanceKm').lean(),
      User.find({}, '-passwordHash -otpHash').sort({ createdAt: -1 }).limit(6).lean(),
      Trip.find({}, 'title slug ownerName stats views likes isFeatured isPublic theme createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    let totalDistanceKm = 0;
    let totalViews = 0;
    let totalLikes = 0;
    const modeDistances = {};

    for (const t of allTrips) {
      totalDistanceKm += Number(t.stats?.totalDistanceKm) || 0;
      totalViews += Number(t.views) || 0;
      totalLikes += Number(t.likes) || 0;
      for (const leg of t.legs || []) {
        const d = Number(leg.distanceKm) || 0;
        modeDistances[leg.mode] = Math.round(((modeDistances[leg.mode] || 0) + d) * 10) / 10;
      }
    }

    return res.json({
      overview: {
        users: {
          total: totalUsers,
          verified: verifiedUsers,
          pending: Math.max(0, totalUsers - verifiedUsers),
          banned: bannedUsers,
        },
        trips: {
          total: totalTrips,
          public: publicTrips,
          private: Math.max(0, totalTrips - publicTrips),
          featured: featuredTrips,
        },
        telemetry: {
          totalDistanceKm: Math.round(totalDistanceKm),
          totalViews,
          totalLikes,
          modeDistances,
        },
        system: {
          db: getDBStatus(),
          uptimeSec: Math.round(process.uptime()),
          nodeVersion: process.version,
        },
        recentUsers,
        recentTrips,
      },
    });
  } catch (err) {
    console.error('[Admin] overview error:', err.message);
    return res.status(500).json({ message: 'Failed to load admin overview.' });
  }
}

async function listUsers(req, res) {
  try {
    const q = (req.query.q || '').trim();
    const filter = q
      ? {
          $or: [
            { name: { $regex: q, $options: 'i' } },
            { email: { $regex: q, $options: 'i' } },
            { homeCity: { $regex: q, $options: 'i' } },
          ],
        }
      : {};

    const users = await User.find(filter, '-passwordHash -otpHash').sort({ createdAt: -1 }).limit(200).lean();

    const tripCounts = await Trip.aggregate([
      { $match: { owner: { $ne: null } } },
      { $group: { _id: '$owner', count: { $sum: 1 }, km: { $sum: '$stats.totalDistanceKm' } } },
    ]);
    const countMap = new Map(tripCounts.map((c) => [String(c._id), c]));

    const enriched = users.map((u) => {
      const st = countMap.get(String(u._id));
      return {
        ...u,
        tripsCount: st?.count || 0,
        totalKm: Math.round(st?.km || 0),
      };
    });

    return res.json({ users: enriched });
  } catch (err) {
    console.error('[Admin] listUsers error:', err.message);
    return res.status(500).json({ message: 'Failed to fetch users.' });
  }
}

async function updateUser(req, res) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (isStrictAdminUser(user)) {
      return res.status(400).json({ message: 'The primary administrator account cannot be modified here.' });
    }

    const { isVerified, isBanned } = req.body || {};
    if (typeof isVerified === 'boolean') {
      user.isVerified = isVerified;
      if (isVerified) {
        user.otpHash = null;
        user.otpExpiresAt = null;
        user.otpAttempts = 0;
      }
    }
    if (typeof isBanned === 'boolean') {
      user.isBanned = isBanned;
    }

    await user.save();
    return res.json({ user: user.toSafeObject() });
  } catch (err) {
    console.error('[Admin] updateUser error:', err.message);
    return res.status(500).json({ message: 'Could not update user.' });
  }
}

async function deleteUser(req, res) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (isStrictAdminUser(user)) {
      return res.status(400).json({ message: 'Cannot delete the primary administrator account.' });
    }

    await Trip.deleteMany({ owner: user._id });
    await user.deleteOne();
    return res.json({ message: 'User and their trips deleted.' });
  } catch (err) {
    console.error('[Admin] deleteUser error:', err.message);
    return res.status(500).json({ message: 'Could not delete user.' });
  }
}

async function listTrips(req, res) {
  try {
    const q = (req.query.q || '').trim();
    const filter = q
      ? {
          $or: [
            { title: { $regex: q, $options: 'i' } },
            { ownerName: { $regex: q, $options: 'i' } },
            { 'stops.name': { $regex: q, $options: 'i' } },
          ],
        }
      : {};

    const trips = await Trip.find(filter)
      .select('title subtitle slug owner ownerName theme aspectRatio isPublic isFeatured stats likes views stops.name stops.countryCode createdAt')
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(200)
      .lean();

    return res.json({ trips });
  } catch (err) {
    console.error('[Admin] listTrips error:', err.message);
    return res.status(500).json({ message: 'Failed to fetch trips.' });
  }
}

async function updateTrip(req, res) {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Trip not found.' });

    const { isFeatured, isPublic, title } = req.body || {};
    if (typeof isFeatured === 'boolean') trip.isFeatured = isFeatured;
    if (typeof isPublic === 'boolean') trip.isPublic = isPublic;
    if (typeof title === 'string' && title.trim()) trip.title = title.trim().slice(0, 100);

    await trip.save();
    return res.json({ trip });
  } catch (err) {
    console.error('[Admin] updateTrip error:', err.message);
    return res.status(500).json({ message: 'Could not update trip.' });
  }
}

async function deleteTrip(req, res) {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Trip not found.' });
    await trip.deleteOne();
    return res.json({ message: 'Trip deleted.' });
  } catch {
    return res.status(500).json({ message: 'Could not delete trip.' });
  }
}

async function notifyUsers(req, res) {
  try {
    const {
      targetMode = 'single', // 'single' | 'multiple' | 'all' | 'verified'
      userIds = [],
      subject,
      message,
      badgeLabel = 'OFFICIAL DISPATCH',
      ctaLabel = '',
      ctaUrl = '',
      buttons = [],
    } = req.body || {};

    const cleanButtons = (Array.isArray(buttons) ? buttons : [])
      .filter((b) => b && typeof b.label === 'string' && typeof b.url === 'string' && b.label.trim() && b.url.trim())
      .slice(0, 4)
      .map((b) => ({ label: b.label.trim().slice(0, 50), url: b.url.trim().slice(0, 300) }));

    if (!cleanButtons.length && ctaLabel && ctaUrl) {
      cleanButtons.push({ label: ctaLabel.trim().slice(0, 50), url: ctaUrl.trim().slice(0, 300) });
    }

    if (!subject || !subject.trim() || !message || !message.trim()) {
      return res.status(400).json({ message: 'Both subject and message are required.' });
    }

    let targets = [];
    if (targetMode === 'all') {
      targets = await User.find({ isBanned: { $ne: true } }, 'name email').lean();
    } else if (targetMode === 'verified') {
      targets = await User.find({ isVerified: true, isBanned: { $ne: true } }, 'name email').lean();
    } else {
      const ids = Array.isArray(userIds) ? userIds.filter(Boolean) : [];
      if (!ids.length) {
        return res.status(400).json({ message: 'Please select at least one recipient.' });
      }
      targets = await User.find({ _id: { $in: ids } }, 'name email').lean();
    }

    if (!targets.length) {
      return res.status(404).json({ message: 'No matching recipients found.' });
    }

    const recipients = [];
    let sentCount = 0;
    let failedCount = 0;

    // Pace sends cleanly to stay well within Resend rate limits
    for (let i = 0; i < targets.length; i++) {
      const u = targets[i];
      try {
        await sendAdminNoticeEmail({
          to: u.email,
          name: u.name,
          subject: subject.trim(),
          message: message.trim(),
          badgeLabel: (badgeLabel || 'OFFICIAL DISPATCH').trim(),
          buttons: cleanButtons,
        });
        sentCount++;
        recipients.push({ userId: u._id, name: u.name, email: u.email, status: 'sent' });
      } catch (err) {
        failedCount++;
        recipients.push({
          userId: u._id,
          name: u.name,
          email: u.email,
          status: 'failed',
          error: err.message || 'Send failed',
        });
      }
      // Small 180ms pause when broadcasting to multiple users
      if (targets.length > 1 && i < targets.length - 1) {
        await new Promise((r) => setTimeout(r, 180));
      }
    }

    const log = await NotificationLog.create({
      subject: subject.trim(),
      message: message.trim(),
      badgeLabel: (badgeLabel || 'OFFICIAL DISPATCH').trim(),
      ctaLabel: cleanButtons[0]?.label || '',
      ctaUrl: cleanButtons[0]?.url || '',
      buttons: cleanButtons,
      targetMode,
      sentCount,
      failedCount,
      recipients,
      sentByEmail: req.user?.email || '',
    });

    if (sentCount === 0 && failedCount > 0) {
      return res.status(502).json({
        message: `Email delivery failed: ${recipients[0]?.error || 'Check Resend configuration.'}`,
        log,
        sentCount,
        failedCount,
      });
    }

    return res.status(201).json({
      message:
        failedCount > 0
          ? `Sent to ${sentCount} user${sentCount === 1 ? '' : 's'} (${failedCount} failed).`
          : `Sent Passport Dispatch to ${sentCount} user${sentCount === 1 ? '' : 's'}!`,
      log,
      sentCount,
      failedCount,
    });
  } catch (err) {
    console.error('[Admin] notifyUsers error:', err.message);
    return res.status(500).json({ message: 'Failed to send notifications.' });
  }
}

async function listNotifications(_req, res) {
  try {
    const notifications = await NotificationLog.find().sort({ createdAt: -1 }).limit(50).lean();
    return res.json({ notifications });
  } catch {
    return res.status(500).json({ message: 'Failed to load notification history.' });
  }
}

async function deleteNotification(req, res) {
  try {
    await NotificationLog.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Notification log deleted.' });
  } catch {
    return res.status(500).json({ message: 'Could not delete notification log.' });
  }
}

module.exports = {
  adminLogin,
  getOverview,
  listUsers,
  updateUser,
  deleteUser,
  listTrips,
  updateTrip,
  deleteTrip,
  notifyUsers,
  listNotifications,
  deleteNotification,
};
