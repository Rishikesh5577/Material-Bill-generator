import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      default: null,
      index: true,
    },
    amount: { type: Number, required: true, min: [0.01, 'Payment amount must be positive'] },
    paymentDate: { type: Date, default: Date.now },
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'],
      default: 'Cash',
    },
    reference: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
