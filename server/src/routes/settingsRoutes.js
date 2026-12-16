import express from 'express';
import { BusinessSettings } from '../models/BusinessSettings.js';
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

export default router;
