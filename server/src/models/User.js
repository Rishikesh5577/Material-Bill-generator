import mongoose from 'mongoose';

export const STAFF_PAGES = [
  'dashboard',
  'terminal',
  'projects',
  'customers',
  'categories',
  'settings',
];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'staff'], default: 'staff' },
    allowedPages: {
      type: [String],
      enum: STAFF_PAGES,
      default: ['dashboard', 'terminal', 'projects', 'customers'],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
