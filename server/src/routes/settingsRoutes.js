import express from 'express';
import { BusinessSettings } from '../models/BusinessSettings.js';
import { Customer } from '../models/Customer.js';
import { Project } from '../models/Project.js';
import { Room } from '../models/Room.js';
import { Unit } from '../models/Unit.js';
import { MeasurementGroup } from '../models/MeasurementGroup.js';
import { Category } from '../models/Category.js';
import { Payment } from '../models/Payment.js';
import { Invoice } from '../models/Invoice.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();

export async function getOrCreateSettings() {
  let settings = await BusinessSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await BusinessSettings.create({ key: 'default' });
  }
  return settings;
}

router.get('/', async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    return res.json(settings);
  } catch (err) {
    return next(err);
  }
});

router.patch('/', requireAdmin, async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    const allowedFields = [
      'businessName',
      'tagline',
      'phone',
      'email',
      'address',
      'gstNumber',
      'billPrefix',
      'invoicePrefix',
      'calculationMode',
      'amountRounding',
      'currencySymbol',
      'enableGst',
      'defaultGstPercent',
      'uiLanguage',
      'requireAuth',
      'termsAndNotes',
    ];
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        settings[key] = req.body[key];
      }
    }
    await settings.save();
    return res.json(settings);
  } catch (err) {
    return next(err);
  }
});

router.get('/backup', requireAdmin, async (_req, res, next) => {
  try {
    const [settings, customers, categories, projects, rooms, units, groups, payments, invoices] =
      await Promise.all([
        BusinessSettings.findOne({ key: 'default' }).lean(),
        Customer.find({ isDeleted: false }).lean(),
        Category.find().lean(),
        Project.find({ isDeleted: false }).lean(),
        Room.find().lean(),
        Unit.find().lean(),
        MeasurementGroup.find().lean(),
        Payment.find({ isDeleted: false }).lean(),
        Invoice.find().lean(),
      ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      customers,
      categories,
      projects,
      rooms,
      units,
      measurementGroups: groups,
      payments,
      invoices,
    };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="material-billing-backup.json"');
    return res.json(payload);
  } catch (err) {
    return next(err);
  }
});

export default router;
