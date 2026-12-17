import mongoose from 'mongoose';
import { CALCULATION_MODES, AMOUNT_ROUNDING_MODES } from '../utils/measurementMath.js';

const categoryRateOverrideSchema = new mongoose.Schema(
  {
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    categoryName: { type: String, required: true },
    rate: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const extraChargeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    chargeType: {
      type: String,
      enum: ['fixed', 'quantity_rate', 'percentage'],
      default: 'fixed',
    },
    quantity: { type: Number, default: 1 },
    rate: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    baseType: {
      type: String,
      enum: ['all_categories', 'selected_categories', 'manual_base'],
      default: 'all_categories',
    },
    baseCategoryIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    manualBaseAmount: { type: Number, default: 0 },
    fixedAmount: { type: Number, default: 0 },
    computedAmount: { type: Number, default: 0 },
    isDeduction: { type: Boolean, default: false },
    note: { type: String, default: '' },
  },
  { timestamps: false }
);

const projectSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer is required'],
      index: true,
    },
    projectNumber: { type: String, required: true, unique: true, trim: true },
    projectName: { type: String, required: [true, 'Project name is required'], trim: true },
    siteAddress: { type: String, default: '', trim: true },
    billDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['Draft', 'In Progress', 'Completed', 'Billed'],
      default: 'In Progress',
      index: true,
    },
    hierarchyMode: {
      type: String,
      enum: ['floor', 'project'],
      default: 'floor',
    },
    calculationMode: {
      type: String,
      enum: CALCULATION_MODES,
      default: 'exact_inches',
    },
    amountRounding: {
      type: String,
      enum: AMOUNT_ROUNDING_MODES,
      default: 'nearest',
    },
    categoryRates: [categoryRateOverrideSchema],
    extraCharges: [extraChargeSchema],
    discountType: { type: String, enum: ['flat', 'percent'], default: 'flat' },
    discountValue: { type: Number, default: 0, min: 0 },
    taxEnabled: { type: Boolean, default: false },
    taxPercent: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

projectSchema.index({ isDeleted: 1, status: 1, createdAt: -1 });

export const Project = mongoose.model('Project', projectSchema);
