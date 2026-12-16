import mongoose from 'mongoose';
import { CALCULATION_TYPES } from '../utils/measurementMath.js';

const measurementRowSchema = new mongoose.Schema(
  {
    label: { type: String, default: '', trim: true },
    lengthInput: { type: String, default: '' },
    widthInput: { type: String, default: '1' },
    nag: { type: Number, default: 1 },
    manualValue: { type: Number, default: null },
    manualAmount: { type: Number, default: null },
    isDeduction: { type: Boolean, default: false },
    computedQuantity: { type: Number, default: 0 },
    computedAmount: { type: Number, default: 0 },
    note: { type: String, default: '', trim: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: false }
);

const measurementGroupSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Unit',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    categoryNameSnapshot: { type: String, required: true, trim: true },
    calculationTypeSnapshot: {
      type: String,
      enum: CALCULATION_TYPES,
      required: true,
    },
    unitLabelSnapshot: { type: String, default: 'ft' },
    rateSnapshot: { type: Number, default: 0, min: 0 },
    rows: [measurementRowSchema],
    categoryTotal: { type: Number, default: 0 },
    amountTotal: { type: Number, default: 0 },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

measurementGroupSchema.index({ unitId: 1, sortOrder: 1 });
measurementGroupSchema.index({ projectId: 1, categoryId: 1 });

export const MeasurementGroup = mongoose.model('MeasurementGroup', measurementGroupSchema);
