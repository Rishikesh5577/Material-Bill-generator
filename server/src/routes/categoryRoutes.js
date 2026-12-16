import express from 'express';
import { Category } from '../models/Category.js';
import { CALCULATION_TYPES } from '../utils/measurementMath.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const activeOnly = req.query.activeOnly === 'true';
    const filter = activeOnly ? { isActive: true } : {};
    const categories = await Category.find(filter).sort({ sortOrder: 1, createdAt: 1 }).lean();
    return res.json(categories);
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      code,
      marathiLabel,
      calculationType,
      defaultRate,
      unitLabel,
      includeInNewUnits,
      showWidthField,
      color,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Category name is required' });
    }
    if (calculationType && !CALCULATION_TYPES.includes(calculationType)) {
      return res.status(400).json({ error: 'Invalid calculation type' });
    }

    const maxOrderDoc = await Category.findOne().sort({ sortOrder: -1 }).lean();
    const category = await Category.create({
      name: String(name).trim(),
      code: String(code || '').trim(),
      marathiLabel: String(marathiLabel || '').trim(),
      calculationType: calculationType || 'feet_inches_nag',
      defaultRate: Number(defaultRate) || 0,
      unitLabel: String(unitLabel || 'ft').trim(),
      includeInNewUnits: Boolean(includeInNewUnits),
      showWidthField: Boolean(showWidthField || calculationType === 'length_width'),
      color: color || '#2563EB',
      sortOrder: (maxOrderDoc?.sortOrder || 0) + 1,
    });
    return res.status(201).json(category);
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    const allowed = [
      'name',
      'code',
      'marathiLabel',
      'calculationType',
      'defaultRate',
      'unitLabel',
      'includeInNewUnits',
      'showWidthField',
      'color',
      'isActive',
      'sortOrder',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        category[key] = req.body[key];
      }
    }
    await category.save();
    return res.json(category);
  } catch (err) {
    return next(err);
  }
});

export default router;
