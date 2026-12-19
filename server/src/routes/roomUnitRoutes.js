import express from 'express';
import { Project } from '../models/Project.js';
import { Room } from '../models/Room.js';
import { Unit } from '../models/Unit.js';
import { Category } from '../models/Category.js';
import { MeasurementGroup } from '../models/MeasurementGroup.js';
import { computeScopeSummary, resolveEffectiveRate } from '../services/summaryService.js';
import { streamBillingPdf } from '../services/pdfService.js';
import { streamMeasurementExcel } from '../services/excelService.js';
import { getOrCreateSettings } from './settingsRoutes.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// --- ROOMS ---

router.post('/projects/:projectId/rooms', async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.projectId, isDeleted: false });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const { name, notes, createDefaultUnit } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Room / Area name is required' });
    }

    const lastRoom = await Room.findOne({ projectId: project._id }).sort({ sortOrder: -1 }).lean();
    const room = await Room.create({
      projectId: project._id,
      name: String(name).trim(),
      notes: String(notes || '').trim(),
      sortOrder: (lastRoom?.sortOrder || 0) + 1,
    });

    if (createDefaultUnit) {
      await createUnitWithDefaults(project, room, {
        name: req.body.defaultUnitName || 'Unit 1',
        unitType: req.body.defaultUnitType || 'Window',
      });
    }

    const summary = await computeScopeSummary({ projectId: project._id });
    return res.status(201).json({ room, summary });
  } catch (err) {
    return next(err);
  }
});

router.patch('/rooms/:roomId', async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });

    if (req.body.name !== undefined) {
      if (!String(req.body.name).trim()) {
        return res.status(400).json({ error: 'Room name cannot be empty' });
      }
      room.name = String(req.body.name).trim();
    }
    if (req.body.notes !== undefined) room.notes = String(req.body.notes).trim();
    if (req.body.sortOrder !== undefined) room.sortOrder = Number(req.body.sortOrder) || 0;
    await room.save();

    const summary = await computeScopeSummary({ projectId: room.projectId });
    return res.json({ room, summary });
  } catch (err) {
    return next(err);
  }
});

router.post('/projects/:projectId/rooms/reorder', async (req, res, next) => {
  try {
    const { orderedRoomIds } = req.body;
    if (!Array.isArray(orderedRoomIds)) {
      return res.status(400).json({ error: 'orderedRoomIds array is required' });
    }
    await Promise.all(
      orderedRoomIds.map((id, idx) => Room.updateOne({ _id: id, projectId: req.params.projectId }, { sortOrder: idx + 1 }))
    );
    const summary = await computeScopeSummary({ projectId: req.params.projectId });
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.post('/rooms/:roomId/duplicate', async (req, res, next) => {
  try {
    const sourceRoom = await Room.findById(req.params.roomId).lean();
    if (!sourceRoom) return res.status(404).json({ error: 'Room not found' });

    const lastRoom = await Room.findOne({ projectId: sourceRoom.projectId }).sort({ sortOrder: -1 }).lean();
    const newRoom = await Room.create({
      projectId: sourceRoom.projectId,
      name: req.body.name ? String(req.body.name).trim() : `${sourceRoom.name} (Copy)`,
      notes: sourceRoom.notes,
      sortOrder: (lastRoom?.sortOrder || 0) + 1,
    });

    const sourceUnits = await Unit.find({ roomId: sourceRoom._id }).sort({ sortOrder: 1 }).lean();
    const parentUnits = sourceUnits.filter((u) => !u.parentUnitId);
    const childUnits = sourceUnits.filter((u) => u.parentUnitId);
    const unitIdMap = new Map();

    for (const su of [...parentUnits, ...childUnits]) {
      const mappedParentId = su.parentUnitId ? unitIdMap.get(String(su.parentUnitId)) || null : null;
      const newUnit = await Unit.create({
        projectId: sourceRoom.projectId,
        roomId: newRoom._id,
        parentUnitId: mappedParentId,
        name: su.name,
        unitType: su.unitType,
        sortOrder: su.sortOrder,
        notes: su.notes,
      });
      unitIdMap.set(String(su._id), newUnit._id);

      const sourceGroups = await MeasurementGroup.find({ unitId: su._id }).sort({ sortOrder: 1 }).lean();
      for (const sg of sourceGroups) {
        await MeasurementGroup.create({
          projectId: sourceRoom.projectId,
          roomId: newRoom._id,
          unitId: newUnit._id,
          categoryId: sg.categoryId,
          categoryNameSnapshot: sg.categoryNameSnapshot,
          calculationTypeSnapshot: sg.calculationTypeSnapshot,
          unitLabelSnapshot: sg.unitLabelSnapshot,
          rateSnapshot: sg.rateSnapshot,
          rows: sg.rows.map(({ _id, ...rest }) => rest),
          categoryTotal: sg.categoryTotal,
          amountTotal: sg.amountTotal,
          sortOrder: sg.sortOrder,
        });
      }
    }

    const summary = await computeScopeSummary({ projectId: sourceRoom.projectId });
    return res.status(201).json({ room: newRoom, summary });
  } catch (err) {
    return next(err);
  }
});

router.delete('/rooms/:roomId', async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });

    await MeasurementGroup.deleteMany({ roomId: room._id });
    await Unit.deleteMany({ roomId: room._id });
    await Room.deleteOne({ _id: room._id });

    await recordAudit({
      entityType: 'Room',
      entityId: room._id,
      projectId: room.projectId,
      action: 'DELETE',
      summary: `Deleted room "${room.name}" and its units`,
      req,
    });

    const summary = await computeScopeSummary({ projectId: room.projectId });
    return res.json({ deleted: true, summary });
  } catch (err) {
    return next(err);
  }
});

router.get('/rooms/:roomId/summary', async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.roomId).lean();
    if (!room) return res.status(404).json({ error: 'Room not found' });
    const summary = await computeScopeSummary({ projectId: room.projectId, roomId: room._id });
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.get('/rooms/:roomId/pdf', async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.roomId).lean();
    if (!room) return res.status(404).json({ error: 'Room not found' });
    const summary = await computeScopeSummary({ projectId: room.projectId, roomId: room._id });
    const business = await getOrCreateSettings();

    const isProjectHierarchy = summary.project?.hierarchyMode === 'project';
    return streamBillingPdf(
      res,
      {
        title: isProjectHierarchy
          ? 'FLOOR / AREA ESTIMATE / MEASUREMENT SHEET'
          : 'FLAT / ROOM ESTIMATE / MEASUREMENT SHEET',
        documentNumber: summary.project.projectNumber,
        billDate: summary.project.billDate,
        scopeLabel: `${isProjectHierarchy ? 'Floor / Area' : 'Flat / Room'}: ${room.name}`,
        business: business.toObject(),
        customer: summary.customer,
        project: summary.project,
        categorySummary: summary.categorySummary,
        extraCharges: [],
        totals: summary.totals,
        rooms: summary.rooms,
        includePayments: false,
      },
      `room-${room.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`
    );
  } catch (err) {
    return next(err);
  }
});

router.get('/rooms/:roomId/excel', async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.roomId).lean();
    if (!room) return res.status(404).json({ error: 'Room not found' });
    const summary = await computeScopeSummary({ projectId: room.projectId, roomId: room._id });
    const business = await getOrCreateSettings();
    const isProjectHierarchy = summary.project?.hierarchyMode === 'project';

    return await streamMeasurementExcel(
      res,
      {
        documentNumber: summary.project.projectNumber,
        billDate: summary.project.billDate,
        scopeLabel: `${isProjectHierarchy ? 'Floor / Area' : 'Flat / Room'}: ${room.name}`,
        business: business.toObject(),
        customer: summary.customer,
        project: summary.project,
        rooms: summary.rooms,
      },
      `${room.name.replace(/[^a-zA-Z0-9_-]/g, '_')}-measurements.xlsx`
    );
  } catch (err) {
    return next(err);
  }
});

// --- UNITS / WINDOWS ---

async function createUnitWithDefaults(
  project,
  room,
  { name, unitType, notes, categoryIds, parentUnitId = null }
) {
  const lastUnit = await Unit.findOne({ roomId: room._id, parentUnitId: parentUnitId || null })
    .sort({ sortOrder: -1 })
    .lean();
  const unit = await Unit.create({
    projectId: project._id,
    roomId: room._id,
    parentUnitId: parentUnitId || null,
    name: String(name).trim(),
    unitType: String(unitType || 'Window').trim(),
    notes: String(notes || '').trim(),
    sortOrder: (lastUnit?.sortOrder || 0) + 1,
  });

  // In 3-level project hierarchy, top-level Flat/Room is a container for Window sub-units
  if (project.hierarchyMode === 'project' && !parentUnitId) {
    return unit;
  }

  let catsToAdd = [];
  if (Array.isArray(categoryIds) && categoryIds.length > 0) {
    catsToAdd = await Category.find({ _id: { $in: categoryIds }, isActive: true })
      .sort({ sortOrder: 1 })
      .lean();
  } else {
    catsToAdd = await Category.find({ isActive: true, includeInNewUnits: true })
      .sort({ sortOrder: 1 })
      .lean();
  }

  for (let i = 0; i < catsToAdd.length; i++) {
    const cat = catsToAdd[i];
    const rate = resolveEffectiveRate(project, { categoryId: cat._id, rateSnapshot: cat.defaultRate });
    await MeasurementGroup.create({
      projectId: project._id,
      roomId: room._id,
      unitId: unit._id,
      categoryId: cat._id,
      categoryNameSnapshot: cat.name,
      calculationTypeSnapshot: cat.calculationType,
      unitLabelSnapshot: cat.unitLabel || 'ft',
      rateSnapshot: rate,
      rows: [],
      categoryTotal: 0,
      amountTotal: 0,
      sortOrder: i + 1,
    });
  }

  return unit;
}

router.post('/rooms/:roomId/units', async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    const project = await Project.findOne({ _id: room.projectId, isDeleted: false });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const { name, unitType, notes, categoryIds, parentUnitId } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Unit / Window name is required' });
    }

    let resolvedParentId = null;
    if (parentUnitId) {
      const parentUnit = await Unit.findOne({ _id: parentUnitId, roomId: room._id }).lean();
      if (!parentUnit) return res.status(404).json({ error: 'Parent Flat / Room not found' });
      resolvedParentId = parentUnit._id;
    }

    const unit = await createUnitWithDefaults(project, room, {
      name,
      unitType,
      notes,
      categoryIds,
      parentUnitId: resolvedParentId,
    });
    const summary = await computeScopeSummary({ projectId: project._id });
    return res.status(201).json({ unit, summary });
  } catch (err) {
    return next(err);
  }
});

router.patch('/units/:unitId', async (req, res, next) => {
  try {
    const unit = await Unit.findById(req.params.unitId);
    if (!unit) return res.status(404).json({ error: 'Unit not found' });

    if (req.body.name !== undefined) {
      if (!String(req.body.name).trim()) {
        return res.status(400).json({ error: 'Unit name cannot be empty' });
      }
      unit.name = String(req.body.name).trim();
    }
    if (req.body.unitType !== undefined) unit.unitType = String(req.body.unitType).trim();
    if (req.body.notes !== undefined) unit.notes = String(req.body.notes).trim();
    if (req.body.sortOrder !== undefined) unit.sortOrder = Number(req.body.sortOrder) || 0;
    await unit.save();

    const summary = await computeScopeSummary({ projectId: unit.projectId });
    return res.json({ unit, summary });
  } catch (err) {
    return next(err);
  }
});

router.delete('/units/:unitId', async (req, res, next) => {
  try {
    const unit = await Unit.findById(req.params.unitId);
    if (!unit) return res.status(404).json({ error: 'Unit not found' });

    const childWindows = await Unit.find({ parentUnitId: unit._id }).select('_id').lean();
    const targetUnitIds = [unit._id, ...childWindows.map((w) => w._id)];

    await MeasurementGroup.deleteMany({ unitId: { $in: targetUnitIds } });
    await Unit.deleteMany({ _id: { $in: targetUnitIds } });

    await recordAudit({
      entityType: 'Unit',
      entityId: unit._id,
      projectId: unit.projectId,
      action: 'DELETE',
      summary: `Deleted unit "${unit.name}"`,
      req,
    });

    const summary = await computeScopeSummary({ projectId: unit.projectId });
    return res.json({ deleted: true, summary });
  } catch (err) {
    return next(err);
  }
});

router.get('/units/:unitId/summary', async (req, res, next) => {
  try {
    const unit = await Unit.findById(req.params.unitId).lean();
    if (!unit) return res.status(404).json({ error: 'Unit not found' });
    const summary = await computeScopeSummary({ projectId: unit.projectId, unitId: unit._id });
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.get('/units/:unitId/pdf', async (req, res, next) => {
  try {
    const unit = await Unit.findById(req.params.unitId).lean();
    if (!unit) return res.status(404).json({ error: 'Unit not found' });
    const room = await Room.findById(unit.roomId).lean();
    const parentFlat = unit.parentUnitId ? await Unit.findById(unit.parentUnitId).lean() : null;
    const summary = await computeScopeSummary({ projectId: unit.projectId, unitId: unit._id });
    const business = await getOrCreateSettings();

    const scopeLabel = [room?.name, parentFlat?.name, unit.name].filter(Boolean).join(' > ');
    const isProjectHierarchy = summary.project?.hierarchyMode === 'project';
    const pdfTitle =
      unit.parentUnitId || !isProjectHierarchy
        ? 'SINGLE WINDOW / WALL ESTIMATE'
        : 'SINGLE FLAT / ROOM ESTIMATE';

    return streamBillingPdf(
      res,
      {
        title: pdfTitle,
        documentNumber: summary.project.projectNumber,
        billDate: summary.project.billDate,
        scopeLabel,
        business: business.toObject(),
        customer: summary.customer,
        project: summary.project,
        categorySummary: summary.categorySummary,
        extraCharges: [],
        totals: summary.totals,
        rooms: summary.rooms,
        includePayments: false,
      },
      `unit-${unit.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`
    );
  } catch (err) {
    return next(err);
  }
});

router.get('/units/:unitId/excel', async (req, res, next) => {
  try {
    const unit = await Unit.findById(req.params.unitId).lean();
    if (!unit) return res.status(404).json({ error: 'Unit not found' });
    const room = await Room.findById(unit.roomId).lean();
    const parentFlat = unit.parentUnitId ? await Unit.findById(unit.parentUnitId).lean() : null;
    const summary = await computeScopeSummary({ projectId: unit.projectId, unitId: unit._id });
    const business = await getOrCreateSettings();
    const scopeLabel = [room?.name, parentFlat?.name, unit.name].filter(Boolean).join(' > ');

    return await streamMeasurementExcel(
      res,
      {
        documentNumber: summary.project.projectNumber,
        billDate: summary.project.billDate,
        scopeLabel,
        business: business.toObject(),
        customer: summary.customer,
        project: summary.project,
        rooms: summary.rooms,
      },
      `${unit.name.replace(/[^a-zA-Z0-9_-]/g, '_')}-measurements.xlsx`
    );
  } catch (err) {
    return next(err);
  }
});

export default router;
