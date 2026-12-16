import mongoose from 'mongoose';

const businessSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    businessName: { type: String, default: 'MeasureBill', trim: true },
    tagline: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    gstNumber: { type: String, default: '', trim: true },
    billPrefix: { type: String, default: 'JOB-', trim: true },
    nextProjectSeq: { type: Number, default: 1 },
    invoicePrefix: { type: String, default: 'INV-', trim: true },
    nextInvoiceSeq: { type: Number, default: 1 },
    calculationMode: {
      type: String,
      enum: ['exact_inches', 'notebook_truncate'],
      default: 'exact_inches',
    },
    amountRounding: {
      type: String,
      enum: ['nearest', 'floor', 'exact'],
      default: 'nearest',
    },
    currencySymbol: { type: String, default: '₹' },
    enableGst: { type: Boolean, default: false },
    defaultGstPercent: { type: Number, default: 18 },
    uiLanguage: { type: String, enum: ['en', 'en_mr'], default: 'en' },
    requireAuth: { type: Boolean, default: false },
    termsAndNotes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export const BusinessSettings = mongoose.model('BusinessSettings', businessSettingsSchema);
