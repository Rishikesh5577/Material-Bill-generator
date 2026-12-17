import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    documentType: {
      type: String,
      enum: ['Estimate', 'Measurement Sheet', 'Invoice'],
      default: 'Invoice',
    },
    scopeType: {
      type: String,
      enum: ['window', 'flat', 'room', 'project'],
      required: true,
    },
    scopeId: { type: mongoose.Schema.Types.ObjectId, required: true },
    scopeName: { type: String, required: true },
    billDate: { type: Date, default: Date.now },
    businessSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    customerSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    projectSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    calculationMethodSnapshot: { type: String, default: 'exact_inches' },
    amountRoundingSnapshot: { type: String, default: 'nearest' },
    roomsSnapshot: { type: [mongoose.Schema.Types.Mixed], default: [] },
    categorySummarySnapshot: { type: [mongoose.Schema.Types.Mixed], default: [] },
    extraChargesSnapshot: { type: [mongoose.Schema.Types.Mixed], default: [] },
    subtotal: { type: Number, default: 0 },
    extraChargesTotal: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    netPayable: { type: Number, default: 0 },
    totalPaidSnapshot: { type: Number, default: 0 },
    balanceSnapshot: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Issued', 'Partially Paid', 'Paid', 'Void'],
      default: 'Issued',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Invoice = mongoose.model('Invoice', invoiceSchema);
