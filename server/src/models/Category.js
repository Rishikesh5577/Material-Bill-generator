import mongoose from 'mongoose';
import { CALCULATION_TYPES } from '../utils/measurementMath.js';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Category name is required'], trim: true },
    code: { type: String, default: '', trim: true },
    marathiLabel: { type: String, default: '', trim: true },
    calculationType: {
      type: String,
      enum: CALCULATION_TYPES,
      default: 'feet_inches_nag',
    },
    defaultRate: { type: Number, default: 0, min: 0 },
    unitLabel: { type: String, default: 'ft', trim: true },
    includeInNewUnits: { type: Boolean, default: false },
    showWidthField: { type: Boolean, default: false },
    color: { type: String, default: '#2563EB' },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

categorySchema.index({ sortOrder: 1, name: 1 });

export const Category = mongoose.model('Category', categorySchema);
