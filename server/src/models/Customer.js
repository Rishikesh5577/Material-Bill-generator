import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Customer name is required'], trim: true },
    mobile: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

customerSchema.index({ name: 'text', mobile: 'text' });
customerSchema.index({ isDeleted: 1, createdAt: -1 });

export const Customer = mongoose.model('Customer', customerSchema);
