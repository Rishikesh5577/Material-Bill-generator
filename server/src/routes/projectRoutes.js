import express from 'express';
import { Project } from '../models/Project.js';
import { Customer } from '../models/Customer.js';
import { Category } from '../models/Category.js';
import { Room } from '../models/Room.js';
import { Unit } from '../models/Unit.js';
import { MeasurementGroup } from '../models/MeasurementGroup.js';
import { AuditLog } from '../models/AuditLog.js';
import { getOrCreateSettings } from './settingsRoutes.js';
import { computeScopeSummary, recalculateProjectGroups } from '../services/summaryService.js';
import { streamBillingPdf } from '../services/pdfService.js';
import { streamMeasurementExcel } from '../services/excelService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const filter = { isDeleted: false };
    if (req.query.customerId) filter.customerId = req.query.customerId;

    const statusParam = String(req.query.status || '').trim();
    const isPendingDues = statusParam === 'Pending Dues';
    if (statusParam && !isPendingDues) {
      filter.status = statusParam;
    }

    const search = String(req.query.q || '').trim().toLowerCase();
    const isLite = req.query.lite === 'true';
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

    let pagedProjects = [];
    let totalCount = 0;

    if (!search && !isPendingDues && hasPagination) {
      totalCount = await Project.countDocuments(filter);
      pagedProjects = await Project.find(filter)
        .populate('customerId', 'name mobile address')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    } else {
      const projects = await Project.find(filter)
        .populate('customerId', 'name mobile address')
        .sort({ createdAt: -1 })
        .lean();

      const filtered = search
        ? projects.filter(
            (p) =>
              p.projectName.toLowerCase().includes(search) ||
              p.projectNumber.toLowerCase().includes(search) ||
              (p.customerId?.name || '').toLowerCase().includes(search) ||
              (p.customerId?.mobile || '').toLowerCase().includes(search)
          )
        : projects;

      if (isPendingDues) {
        const withAllSummaries = await Promise.all(
          filtered.map(async (p) => {
            const summary = await computeScopeSummary({ projectId: p._id });
            return {
              ...p,
              customer: p.customerId,
              totals: summary.totals,
              roomCount: summary.rooms.length,
            };
          })
        );
        const pendingOnly = withAllSummaries.filter((p) => (p.totals?.remainingBalance || 0) > 0);
        if (!hasPagination) {
          return res.json(pendingOnly);
        }
        totalCount = pendingOnly.length;
        const startIdx = (page - 1) * limit;
        return res.json({
          items: pendingOnly.slice(startIdx, startIdx + limit),
          page,
          limit,
          totalCount,
          totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        });
      }

      totalCount = filtered.length;
      if (hasPagination) {
        const startIdx = (page - 1) * limit;
        pagedProjects = filtered.slice(startIdx, startIdx + limit);
      } else {
        pagedProjects = filtered;
      }
    }

    const resultItems = isLite
      ? pagedProjects.map((p) => ({
          _id: p._id,
          projectNumber: p.projectNumber,
          projectName: p.projectName,
          status: p.status,
          billDate: p.billDate,
          customer: p.customerId,
        }))
      : await Promise.all(
          pagedProjects.map(async (p) => {
            const summary = await computeScopeSummary({ projectId: p._id });
            return {
              ...p,
              customer: p.customerId,
              totals: summary.totals,
              roomCount: summary.rooms.length,
            };
          })
        );

    if (hasPagination) {
      return res.json({
        items: resultItems,
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      });
    }

    return res.json(resultItems);
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      customerId,
      projectName,
      siteAddress,
      billDate,
      status,
      notes,
      createDefaultRoom,
      hierarchyMode,
    } = req.body;

    if (!customerId) {
      return res.status(400).json({ error: 'Customer is required' });
    }
    const customer = await Customer.findOne({ _id: customerId, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ error: 'Selected customer was not found' });
    }
    if (!projectName || !String(projectName).trim()) {
      return res.status(400).json({ error: 'Project / Job name is required' });
    }

    const settings = await getOrCreateSettings();
    const seq = settings.nextProjectSeq || 1;
    const projectNumber =
      req.body.projectNumber && String(req.body.projectNumber).trim()
        ? String(req.body.projectNumber).trim()
        : `${settings.billPrefix || 'JOB-'}${String(seq).padStart(3, '0')}`;

    settings.nextProjectSeq = seq + 1;
    await settings.save();

    const activeCategories = await Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
    const categoryRates = activeCategories.map((c) => ({
      categoryId: c._id,
      categoryName: c.name,
      rate: Number(c.defaultRate) || 0,
    }));

    const project = await Project.create({
      customerId: customer._id,
      projectNumber,
      projectName: String(projectName).trim(),
      siteAddress: String(siteAddress || customer.address || '').trim(),
      billDate: billDate ? new Date(billDate) : new Date(),
      status: status || 'In Progress',
      hierarchyMode: hierarchyMode === 'project' ? 'project' : 'floor',
      calculationMode: req.body.calculationMode || settings.calculationMode || 'exact_inches',
      amountRounding: req.body.amountRounding || settings.amountRounding || 'nearest',
      categoryRates,
      taxEnabled: Boolean(settings.enableGst),
      taxPercent: settings.enableGst ? Number(settings.defaultGstPercent) || 0 : 0,
      notes: String(notes || '').trim(),
    });

    if (createDefaultRoom === true) {
      const defaultRoom = await Room.create({
        projectId: project._id,
        name: 'General / Windows',
        sortOrder: 1,
      });
      const defaultUnit = await Unit.create({
        projectId: project._id,
        roomId: defaultRoom._id,
        name: 'Window 1',
        unitType: 'Window',
        sortOrder: 1,
      });

      const defaultCats = activeCategories.filter((c) => c.includeInNewUnits);
      for (let i = 0; i < defaultCats.length; i++) {
        const cat = defaultCats[i];
        await MeasurementGroup.create({
          projectId: project._id,
          roomId: defaultRoom._id,
          unitId: defaultUnit._id,
          categoryId: cat._id,
          categoryNameSnapshot: cat.name,
          calculationTypeSnapshot: cat.calculationType,
          unitLabelSnapshot: cat.unitLabel || 'ft',
          rateSnapshot: Number(cat.defaultRate) || 0,
          rows: [],
          categoryTotal: 0,
          amountTotal: 0,
          sortOrder: i + 1,
        });
      }
    }

    await recordAudit({
      entityType: 'Project',
      entityId: project._id,
      projectId: project._id,
      action: 'CREATE',
      summary: `Created project ${project.projectNumber} (${project.projectName})`,
      req,
    });

    const summary = await computeScopeSummary({ projectId: project._id });
    return res.status(201).json(summary);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const summary = await computeScopeSummary({ projectId: req.params.id });
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.get('/:projectId/summary', async (req, res, next) => {
  try {
    const summary = await computeScopeSummary({ projectId: req.params.projectId });
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.get('/:projectId/pdf', async (req, res, next) => {
  try {
    const summary = await computeScopeSummary({ projectId: req.params.projectId });
    const business = await getOrCreateSettings();
    const safeName = summary.project.projectNumber.replace(/[^a-zA-Z0-9_-]/g, '_');

    return streamBillingPdf(
      res,
      {
        title: 'PROJECT BILL / ESTIMATE',
        documentNumber: summary.project.projectNumber,
        billDate: summary.project.billDate,
        scopeLabel: 'Full Consolidated Project',
        business: business.toObject(),
        customer: summary.customer,
        project: summary.project,
        categorySummary: summary.categorySummary,
        extraCharges: summary.extraCharges,
        totals: summary.totals,
        rooms: summary.rooms,
        notes: summary.project.notes,
      },
      `${safeName}-full-bill.pdf`
    );
  } catch (err) {
    return next(err);
  }
});

router.get('/:projectId/excel', async (req, res, next) => {
  try {
    const summary = await computeScopeSummary({ projectId: req.params.projectId });
    const business = await getOrCreateSettings();
    const safeName = summary.project.projectNumber.replace(/[^a-zA-Z0-9_-]/g, '_');

    return await streamMeasurementExcel(
      res,
      {
        documentNumber: summary.project.projectNumber,
        billDate: summary.project.billDate,
        scopeLabel: 'Full Consolidated Project',
        business: business.toObject(),
        customer: summary.customer,
        project: summary.project,
        rooms: summary.rooms,
      },
      `${safeName}-measurement-sheet.xlsx`
    );
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, isDeleted: false });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const simpleFields = [
      'projectName',
      'siteAddress',
      'billDate',
      'status',
      'notes',
      'discountType',
      'discountValue',
      'taxEnabled',
      'taxPercent',
    ];
    for (const key of simpleFields) {
      if (req.body[key] !== undefined) project[key] = req.body[key];
    }

    let needsRecalc = false;
    if (req.body.calculationMode && req.body.calculationMode !== project.calculationMode) {
      project.calculationMode = req.body.calculationMode;
      needsRecalc = true;
    }
    if (req.body.amountRounding && req.body.amountRounding !== project.amountRounding) {
      project.amountRounding = req.body.amountRounding;
      needsRecalc = true;
    }
    if (Array.isArray(req.body.categoryRates)) {
      project.categoryRates = req.body.categoryRates.map((cr) => ({
        categoryId: cr.categoryId,
        categoryName: cr.categoryName,
        rate: Math.max(0, Number(cr.rate) || 0),
      }));
      needsRecalc = true;
      await recordAudit({
        entityType: 'Project',
        entityId: project._id,
        projectId: project._id,
        action: 'UPDATE_RATES',
        summary: `Updated project category rates`,
        req,
      });
    }
    if (Array.isArray(req.body.extraCharges)) {
      project.extraCharges = req.body.extraCharges;
    }

    await project.save();
    if (needsRecalc) {
      await recalculateProjectGroups(project);
    }

    const summary = await computeScopeSummary({ projectId: project._id });
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, isDeleted: false });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    project.isDeleted = true;
    await project.save();
    await recordAudit({
      entityType: 'Project',
      entityId: project._id,
      projectId: project._id,
      action: 'DELETE',
      summary: `Archived project ${project.projectNumber}`,
      req,
    });
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/:projectId/audit-logs', async (req, res, next) => {
  try {
    const logs = await AuditLog.find({ projectId: req.params.projectId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json(logs);
  } catch (err) {
    return next(err);
  }
});

export default router;
