const mongoose = require('mongoose');

const recipientSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, default: '' },
    email: { type: String, required: true },
    status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
    error: { type: String, default: '' },
  },
  { _id: false }
);

const notificationLogSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, maxlength: 4000 },
    badgeLabel: { type: String, default: 'OFFICIAL DISPATCH', maxlength: 40 },
    ctaLabel: { type: String, default: '', maxlength: 50 },
    ctaUrl: { type: String, default: '', maxlength: 300 },
    buttons: {
      type: [
        {
          label: { type: String, maxlength: 50 },
          url: { type: String, maxlength: 300 },
        },
      ],
      default: [],
    },
    targetMode: {
      type: String,
      enum: ['single', 'multiple', 'all', 'verified'],
      default: 'single',
    },
    sentCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    recipients: { type: [recipientSchema], default: [] },
    sentByEmail: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('NotificationLog', notificationLogSchema);
