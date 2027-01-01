const bcrypt = require('bcrypt');
const User = require('../models/User');

async function ensureSingleAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (!adminEmail || !adminPassword) {
    console.warn('[Admin] ADMIN_EMAIL or ADMIN_PASSWORD not set in backend/.env — skipping admin seed.');
    return;
  }

  try {
    // Enforce strictly a SINGLE admin across the entire database
    await User.updateMany(
      { role: 'admin', email: { $ne: adminEmail } },
      { $set: { role: 'user' } }
    );

    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const existing = await User.findOne({ email: adminEmail });

    if (existing) {
      let changed = false;
      if (existing.role !== 'admin') {
        existing.role = 'admin';
        changed = true;
      }
      if (!existing.isVerified) {
        existing.isVerified = true;
        changed = true;
      }
      if (existing.isBanned) {
        existing.isBanned = false;
        changed = true;
      }
      const matches = await bcrypt.compare(adminPassword, existing.passwordHash);
      if (!matches) {
        existing.passwordHash = passwordHash;
        changed = true;
      }
      if (changed) {
        await existing.save();
        console.log(`[Admin] Synced single admin account: ${adminEmail}`);
      } else {
        console.log(`[Admin] Single admin verified: ${adminEmail}`);
      }
    } else {
      await User.create({
        name: 'Asjad Iftakhar',
        email: adminEmail,
        passwordHash,
        avatarColor: '#f59e0b',
        bio: 'Travel-Duo Founder & Administrator',
        homeCity: 'New Delhi, India',
        role: 'admin',
        isVerified: true,
        isBanned: false,
      });
      console.log(`[Admin] Created single admin account: ${adminEmail}`);
    }
  } catch (err) {
    console.error('[Admin] Failed to ensure admin account:', err.message);
  }
}

module.exports = { ensureSingleAdmin };
