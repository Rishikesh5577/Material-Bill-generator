import { Project } from '../models/Project.js';
import { Customer } from '../models/Customer.js';
import { Room } from '../models/Room.js';
import { Unit } from '../models/Unit.js';
import { MeasurementGroup } from '../models/MeasurementGroup.js';
import { Payment } from '../models/Payment.js';
import {
  computeExtraCharge,
  recalculateMeasurementGroup,
  roundCurrency,
} from '../utils/measurementMath.js';

/**
 * Resolves effective category rate for a project (override first, else group's rateSnapshot).
 */
export function resolveEffectiveRate(project, group) {
  if (group.categoryId && Array.isArray(project.categoryRates)) {
    const override = project.categoryRates.find(
      (r) => String(r.categoryId) === String(group.categoryId)
    );
    if (override) return Number(override.rate) || 0;
  }
  return Number(group.rateSnapshot) || 0;
}

/**
 * Re-evaluates all measurement groups belonging to a project whenever calculationMode,
 * amountRounding, or project categoryRates change.
 */
export async function recalculateProjectGroups(project) {
  const groups = await MeasurementGroup.find({ projectId: project._id });
  const options = {
    calculationMode: project.calculationMode || 'exact_inches',
    amountRounding: project.amountRounding || 'nearest',
  };

  for (const group of groups) {
    const effectiveRate = resolveEffectiveRate(project, group);
    group.rateSnapshot = effectiveRate;
    const result = recalculateMeasurementGroup(group.toObject(), options);
    group.rows = result.rows;
    group.categoryTotal = result.categoryTotal;
    group.amountTotal = result.amountTotal;
    await group.save();
  }
}

/**
 * Computes live summary (single window, single room, or full project)
 * directly from the single-source MeasurementGroup records.
 */
export async function computeScopeSummary({ projectId, roomId = null, unitId = null }) {
  const project = await Project.findOne({ _id: projectId, isDeleted: false }).lean();
  if (!project) {
    const err = new Error('Project not found');
    err.status = 404;
    throw err;
  }

  const customer = await Customer.findById(project.customerId).lean();
  const roomFilter = { projectId: project._id };
  if (roomId) roomFilter._id = roomId;

  let rooms = await Room.find(roomFilter).sort({ sortOrder: 1, createdAt: 1 }).lean();

  const unitFilter = { projectId: project._id };
  if (roomId) unitFilter.roomId = roomId;

  let units = [];
  let scopeUnit = null;
  let parentFlatForSingleWindow = null;

  if (unitId) {
    scopeUnit = await Unit.findById(unitId).lean();
    if (scopeUnit) {
      if (scopeUnit.parentUnitId) {
        parentFlatForSingleWindow = await Unit.findById(scopeUnit.parentUnitId).lean();
        units = parentFlatForSingleWindow ? [parentFlatForSingleWindow, scopeUnit] : [scopeUnit];
      } else {
        const childWindows = await Unit.find({ parentUnitId: scopeUnit._id })
          .sort({ sortOrder: 1, createdAt: 1 })
          .lean();
        units = [scopeUnit, ...childWindows];
      }
      const targetRoomId = String(scopeUnit.roomId);
      rooms = rooms.filter((r) => String(r._id) === targetRoomId);
      if (rooms.length === 0) {
        const parentRoom = await Room.findById(targetRoomId).lean();
        if (parentRoom) rooms = [parentRoom];
      }
    }
  } else {
    units = await Unit.find(unitFilter).sort({ sortOrder: 1, createdAt: 1 }).lean();
  }

  const groupFilter = { projectId: project._id };
  if (roomId) groupFilter.roomId = roomId;
  if (unitId) {
    const unitIds = units.map((u) => u._id);
    groupFilter.unitId = unitIds.length > 0 ? { $in: unitIds } : unitId;
  }

  const groups = await MeasurementGroup.find(groupFilter).sort({ sortOrder: 1, createdAt: 1 }).lean();

  const groupsByUnit = new Map();
  for (const g of groups) {
    const key = String(g.unitId);
    if (!groupsByUnit.has(key)) groupsByUnit.set(key, []);
    groupsByUnit.get(key).push(g);
  }

  const topUnitsByRoom = new Map();
  const windowsByParent = new Map();
  for (const u of units) {
    if (u.parentUnitId) {
      const pKey = String(u.parentUnitId);
      if (!windowsByParent.has(pKey)) windowsByParent.set(pKey, []);
      windowsByParent.get(pKey).push(u);
    } else {
      const rKey = String(u.roomId);
      if (!topUnitsByRoom.has(rKey)) topUnitsByRoom.set(rKey, []);
      topUnitsByRoom.get(rKey).push(u);
    }
  }

  const categoryAccumulator = new Map();
  const amountByCategoryId = {};
  const amountRounding = project.amountRounding || 'nearest';

  function mapUnitGroups(targetUnitId) {
    const mapped = (groupsByUnit.get(String(targetUnitId)) || []).map((g) => {
      const key = g.categoryId ? String(g.categoryId) : `name:${g.categoryNameSnapshot}`;
      const existing = categoryAccumulator.get(key) || {
        categoryId: g.categoryId ? String(g.categoryId) : null,
        categoryName: g.categoryNameSnapshot,
        calculationType: g.calculationTypeSnapshot,
        unitLabel: g.unitLabelSnapshot || 'ft',
        rate: Number(g.rateSnapshot) || 0,
        totalQuantity: 0,
        totalAmount: 0,
        rowCount: 0,
      };

      existing.totalQuantity =
        Math.round((existing.totalQuantity + (Number(g.categoryTotal) || 0) + Number.EPSILON) * 100) /
        100;
      existing.rowCount += (g.rows || []).length;
      if (g.calculationTypeSnapshot === 'manual_amount') {
        existing.totalAmount += Number(g.amountTotal) || 0;
      } else {
        existing.totalAmount = roundCurrency(
          existing.totalQuantity * existing.rate,
          amountRounding
        );
      }
      categoryAccumulator.set(key, existing);

      return {
        ...g,
        categoryTotal: Number(g.categoryTotal) || 0,
        amountTotal: Number(g.amountTotal) || 0,
      };
    });

    const total = roundCurrency(
      mapped.reduce((sum, g) => sum + (Number(g.amountTotal) || 0), 0),
      amountRounding
    );
    return { groups: mapped, total };
  }

  const structuredRooms = rooms.map((room) => {
    const roomUnits = (topUnitsByRoom.get(String(room._id)) || []).map((unit) => {
      const direct = mapUnitGroups(unit._id);
      const childWindows = (windowsByParent.get(String(unit._id)) || []).map((win) => {
        const wRes = mapUnitGroups(win._id);
        return {
          ...win,
          groups: wRes.groups,
          unitTotal: wRes.total,
        };
      });

      const unitTotal = roundCurrency(
        direct.total + childWindows.reduce((sum, w) => sum + w.unitTotal, 0),
        amountRounding
      );

      return {
        ...unit,
        groups: direct.groups,
        windows: childWindows,
        unitTotal,
      };
    });

    const roomTotal = roundCurrency(
      roomUnits.reduce((sum, u) => sum + u.unitTotal, 0),
      amountRounding
    );

    return {
      ...room,
      units: roomUnits,
      roomTotal,
    };
  });

  const categorySummary = Array.from(categoryAccumulator.values()).filter(
    (c) => c.rowCount > 0 || c.totalQuantity !== 0 || c.totalAmount !== 0
  );

  for (const cat of categorySummary) {
    if (cat.categoryId) {
      amountByCategoryId[cat.categoryId] = cat.totalAmount;
    }
  }

  const categoriesSubtotal = roundCurrency(
    categorySummary.reduce((sum, c) => sum + c.totalAmount, 0),
    amountRounding
  );

  const isFullProject = !roomId && !unitId;

  const extraCharges = isFullProject
    ? (project.extraCharges || []).map((charge) => {
        const computedAmount = computeExtraCharge(
          charge,
          amountByCategoryId,
          categoriesSubtotal,
          amountRounding
        );
        return {
          ...charge,
          computedAmount,
        };
      })
    : [];

  const extraChargesTotal = roundCurrency(
    extraCharges.reduce((sum, ch) => sum + (Number(ch.computedAmount) || 0), 0),
    amountRounding
  );

  const grossTotal = roundCurrency(categoriesSubtotal + extraChargesTotal, amountRounding);

  const discountAmount = isFullProject
    ? project.discountType === 'percent'
      ? roundCurrency((grossTotal * (Number(project.discountValue) || 0)) / 100, amountRounding)
      : roundCurrency(Number(project.discountValue) || 0, amountRounding)
    : 0;

  const afterDiscount = Math.max(0, grossTotal - discountAmount);

  const taxAmount =
    isFullProject && project.taxEnabled
      ? roundCurrency((afterDiscount * (Number(project.taxPercent) || 0)) / 100, amountRounding)
      : 0;

  const netPayable = roundCurrency(afterDiscount + taxAmount, amountRounding);

  const payments = await Payment.find({ projectId: project._id, isDeleted: false })
    .sort({ paymentDate: -1, createdAt: -1 })
    .lean();

  const totalPaid = roundCurrency(
    payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    amountRounding
  );

  const remainingBalance = roundCurrency(netPayable - totalPaid, amountRounding);

  return {
    scopeType: unitId ? 'window' : roomId ? 'room' : 'project',
    scopeId: unitId || roomId || project._id,
    project,
    customer,
    rooms: structuredRooms,
    categorySummary,
    extraCharges,
    totals: {
      categoriesSubtotal,
      extraChargesTotal,
      grossTotal,
      discountAmount,
      taxAmount,
      netPayable,
      totalPaid,
      remainingBalance,
    },
    payments,
  };
}
