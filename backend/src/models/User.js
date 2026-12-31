const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    avatarColor: {
      type: String,
      default: '#f59e0b',
    },
    bio: {
      type: String,
      default: 'Explorer & visual storyteller',
      maxlength: 180,
    },
    homeCity: {
      type: String,
      default: 'New Delhi, India',
      maxlength: 80,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    avatarColor: this.avatarColor,
    bio: this.bio,
    homeCity: this.homeCity,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
