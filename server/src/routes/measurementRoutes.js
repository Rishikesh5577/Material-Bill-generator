import express from 'express';
import { Unit } from '../models/Unit.js';
import { Project } from '../models/Project.js';
import { Category } from '../models/Category.js';
import { MeasurementGroup } from '../models/MeasurementGroup.js';
import { computeScopeSummary, resolveEffectiveRate } from '../services/summaryService.js';
import { CALCULATION_TYPES, recalculateMeasurementGroup } from '../utils/measurementMath.js';

const router = express.Router();

function getProjectCalcOptions(project) {
  return {
    calculationMode: project?.calculationMode || 'exact_inches',
    amountRounding: project?.amountRounding || 'nearest',
  };
}

router.post('/units/:unitId/measurement-groups', async (req, res, next) => {
  try {
    const unit = await Unit.findById(req.params.unitId);
    if (!unit) return res.status(404).json({ error: 'Unit not found' });
    const project = await Project.findOne({ _id: unit.projectId, isDeleted: false });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    let category = null;
    if (req.body.categoryId) {
      category = await Category.findById(req.body.categoryId).lean();
      if (!category) return res.status(404).json({ error: 'Category not found' });
    }

    const categoryNameSnapshot = category?.name || String(req.body.categoryName || '').trim();
    if (!categoryNameSnapshot) {
      return res.status(400).json({ error: 'Category is required' });
    }

    const calculationTypeSnapshot =
      category?.calculationType || req.body.calculationType || 'feet_inches_nag';
    if (!CALCULATION_TYPES.includes(calculationTypeSnapshot)) {
      return res.status(400).json({ error: 'Invalid calculation type' });
    }

    // Check if this category already exists on this unit
    if (category) {
      const existing = await MeasurementGroup.findOne({
        unitId: unit._id,
        categoryId: category._id,
      });
      if (existing) {
        const summary = await computeScopeSummary({ projectId: project._id });
        return res.json({ group: existing, summary });
      }
    }

    const rateSnapshot =
      req.body.rate !== undefined
        ? Number(req.body.rate) || 0
        : category
        ? resolveEffectiveRate(project, { categoryId: category._id, rateSnapshot: category.defaultRate })
        : 0;

    const lastGroup = await MeasurementGroup.findOne({ unitId: unit._id })
      .sort({ sortOrder: -1 })
      .lean();

    const group = await MeasurementGroup.create({
      projectId: project._id,
      roomId: unit.roomId,
      unitId: unit._id,
      categoryId: category?._id || null,
      categoryNameSnapshot,
      calculationTypeSnapshot,
      unitLabelSnapshot: category?.unitLabel || req.body.unitLabel || 'ft',
      rateSnapshot,
      rows: [],
      categoryTotal: 0,
      amountTotal: 0,
      sortOrder: (lastGroup?.sortOrder || 0) + 1,
    });

    const summary = await computeScopeSummary({ projectId: project._id });
    return res.status(201).json({ group, summary });
  } catch (err) {
    return next(err);
  }
});

router.patch('/measurement-groups/:id', async (req, res, next) => {
  try {
    const group = await MeasurementGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ error: 'Measurement group not found' });
    const project = await Project.findById(group.projectId);

    if (req.body.rateSnapshot !== undefined) {
      group.rateSnapshot = Math.max(0, Number(req.body.rateSnapshot) || 0);
    }
    if (req.body.categoryNameSnapshot !== undefined && String(req.body.categoryNameSnapshot).trim()) {
      group.categoryNameSnapshot = String(req.body.categoryNameSnapshot).trim();
    }

    const recalc = recalculateMeasurementGroup(group.toObject(), getProjectCalcOptions(project));
    group.rows = recalc.rows;
    group.categoryTotal = recalc.categoryTotal;
    group.amountTotal = recalc.amountTotal;
    await group.save();

    const summary = await computeScopeSummary({ projectId: group.projectId });
    return res.json({ group, summary });
  } catch (err) {
    return next(err);
  }
});

router.delete('/measurement-groups/:id', async (req, res, next) => {
  try {
    const group = await MeasurementGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ error: 'Measurement group not found' });
    const projectId = group.projectId;
    await MeasurementGroup.deleteOne({ _id: group._id });

    const summary = await computeScopeSummary({ projectId });
    return res.json({ deleted: true, summary });
  } catch (err) {
    return next(err);
  }
});

router.post('/measurement-groups/:id/rows', async (req, res, next) => {
  try {
    const group = await MeasurementGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ error: 'Measurement group not found' });
    const project = await Project.findById(group.projectId);

    const newRow = {
      label: String(req.body.label || '').trim(),
      lengthInput: req.body.lengthInput !== undefined ? String(req.body.lengthInput).trim() : '',
      widthInput: req.body.widthInput !== undefined ? String(req.body.widthInput).trim() : '1',
      nag: req.body.nag !== undefined && req.body.nag !== '' ? Number(req.body.nag) : 1,
      manualValue:
        req.body.manualValue !== undefined && req.body.manualValue !== '' && req.body.manualValue !== null
          ? Number(req.body.manualValue)
          : null,
      manualAmount:
        req.body.manualAmount !== undefined && req.body.manualAmount !== '' && req.body.manualAmount !== null
          ? Number(req.body.manualAmount)
          : null,
      isDeduction: Boolean(req.body.isDeduction),
      note: String(req.body.note || '').trim(),
      sortOrder: group.rows.length + 1,
    };

    const candidate = group.toObject();
    candidate.rows = [...(candidate.rows || []), newRow];

    let recalc;
    try {
      recalc = recalculateMeasurementGroup(candidate, getProjectCalcOptions(project));
    } catch (calcErr) {
      return res.status(400).json({ error: calcErr.message });
    }

    group.rows = recalc.rows;
    group.categoryTotal = recalc.categoryTotal;
    group.amountTotal = recalc.amountTotal;
    await group.save();

    const summary = await computeScopeSummary({ projectId: group.projectId });
    return res.status(201).json({ group, summary });
  } catch (err) {
    return next(err);
  }
});

router.patch('/measurement-groups/:id/rows/:rowId', async (req, res, next) => {
  try {
    const group = await MeasurementGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ error: 'Measurement group not found' });
    const project = await Project.findById(group.projectId);

    const candidate = group.toObject();
    const rowIdx = (candidate.rows || []).findIndex((r) => String(r._id) === String(req.params.rowId));
    if (rowIdx === -1) {
      return res.status(404).json({ error: 'Measurement row not found' });
    }

    const existing = candidate.rows[rowIdx];
    candidate.rows[rowIdx] = {
      ...existing,
      label: req.body.label !== undefined ? String(req.body.label).trim() : existing.label,
      lengthInput:
        req.body.lengthInput !== undefined ? String(req.body.lengthInput).trim() : existing.lengthInput,
      widthInput:
        req.body.widthInput !== undefined ? String(req.body.widthInput).trim() : existing.widthInput,
      nag: req.body.nag !== undefined ? Number(req.body.nag) : existing.nag,
      manualValue:
        req.body.manualValue !== undefined
          ? req.body.manualValue === '' || req.body.manualValue === null
            ? null
            : Number(req.body.manualValue)
          : existing.manualValue,
      manualAmount:
        req.body.manualAmount !== undefined
          ? req.body.manualAmount === '' || req.body.manualAmount === null
            ? null
            : Number(req.body.manualAmount)
          : existing.manualAmount,
      isDeduction: req.body.isDeduction !== undefined ? Boolean(req.body.isDeduction) : existing.isDeduction,
      note: req.body.note !== undefined ? String(req.body.note).trim() : existing.note,
    };

    let recalc;
    try {
      recalc = recalculateMeasurementGroup(candidate, getProjectCalcOptions(project));
    } catch (calcErr) {
      return res.status(400).json({ error: calcErr.message });
    }

    group.rows = recalc.rows;
    group.categoryTotal = recalc.categoryTotal;
    group.amountTotal = recalc.amountTotal;
    await group.save();

    const summary = await computeScopeSummary({ projectId: group.projectId });
    return res.json({ group, summary });
  } catch (err) {
    return next(err);
  }
});

router.delete('/measurement-groups/:id/rows/:rowId', async (req, res, next) => {
  try {
    const group = await MeasurementGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ error: 'Measurement group not found' });
    const project = await Project.findById(group.projectId);

    const candidate = group.toObject();
    const filtered = (candidate.rows || []).filter((r) => String(r._id) !== String(req.params.rowId));
    if (filtered.length === (candidate.rows || []).length) {
      return res.status(404).json({ error: 'Measurement row not found' });
    }
    candidate.rows = filtered;

    const recalc = recalculateMeasurementGroup(candidate, getProjectCalcOptions(project));
    group.rows = recalc.rows;
    group.categoryTotal = recalc.categoryTotal;
    group.amountTotal = recalc.amountTotal;
    await group.save();

    const summary = await computeScopeSummary({ projectId: group.projectId });
    return res.json({ group, summary });
  } catch (err) {
    return next(err);
  }
});

/**
 * Copy rows from another MeasurementGroup in the same unit (e.g. copy Patti rows to Chappas).
 */
router.post('/measurement-groups/:targetGroupId/copy-from', async (req, res, next) => {
  try {
    const targetGroup = await MeasurementGroup.findById(req.params.targetGroupId);
    if (!targetGroup) return res.status(404).json({ error: 'Target measurement group not found' });

    const sourceGroup = await MeasurementGroup.findById(req.body.sourceGroupId).lean();
    if (!sourceGroup) return res.status(404).json({ error: 'Source measurement group not found' });

    const project = await Project.findById(targetGroup.projectId);
    const labelFilter = req.body.labelFilter ? String(req.body.labelFilter).trim().toLowerCase() : null;

    let rowsToCopy = sourceGroup.rows || [];
    if (labelFilter) {
      rowsToCopy = rowsToCopy.filter((r) => String(r.label || '').toLowerCase().includes(labelFilter));
    }

    if (rowsToCopy.length === 0) {
      return res.status(400).json({ error: 'No matching rows found to copy' });
    }

    const candidate = targetGroup.toObject();
    const copied = rowsToCopy.map((r, i) => ({
      label: r.label,
      lengthInput: r.lengthInput,
      widthInput: r.widthInput,
      nag: r.nag,
      manualValue: r.manualValue,
      manualAmount: r.manualAmount,
      isDeduction: r.isDeduction,
      note: r.note,
      sortOrder: (candidate.rows?.length || 0) + i + 1,
    }));

    candidate.rows = [...(candidate.rows || []), ...copied];
    const recalc = recalculateMeasurementGroup(candidate, getProjectCalcOptions(project));
    targetGroup.rows = recalc.rows;
    targetGroup.categoryTotal = recalc.categoryTotal;
    targetGroup.amountTotal = recalc.amountTotal;
    await targetGroup.save();

    const summary = await computeScopeSummary({ projectId: targetGroup.projectId });
    return res.json({ group: targetGroup, copiedCount: copied.length, summary });
  } catch (err) {
    return next(err);
  }
});

export default router;
