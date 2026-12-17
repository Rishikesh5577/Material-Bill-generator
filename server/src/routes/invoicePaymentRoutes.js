import express from 'express';
import { Project } from '../models/Project.js';
import { Room } from '../models/Room.js';
import { Unit } from '../models/Unit.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { computeScopeSummary } from '../services/summaryService.js';
import { streamBillingPdf } from '../services/pdfService.js';
import { getOrCreateSettings } from './settingsRoutes.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// --- INVOICES (IMMUTABLE SNAPSHOTS) ---

router.get('/invoices', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.projectId) filter.projectId = req.query.projectId;
    const invoices = await Invoice.find(filter).sort({ createdAt: -1 }).lean();
    return res.json(invoices);
  } catch (err) {
    return next(err);
  }
});

router.get('/invoices/:id', async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    return res.json(invoice);
  } catch (err) {
    return next(err);
  }
});

router.post('/projects/:projectId/invoices', async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.projectId, isDeleted: false });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const scopeType = req.body.scopeType || 'project';
    const documentType = req.body.documentType || 'Invoice';
    let scopeId = project._id;
    let scopeName = project.projectName;
    let roomId = null;
    let unitId = null;

    if (scopeType === 'window' || scopeType === 'flat') {
      if (!req.body.scopeId) {
        return res.status(400).json({ error: 'Unit ID is required for flat/window invoice' });
      }
      const unit = await Unit.findById(req.body.scopeId).lean();
      if (!unit) return res.status(404).json({ error: 'Unit not found' });
      const room = await Room.findById(unit.roomId).lean();
      const parentFlat = unit.parentUnitId ? await Unit.findById(unit.parentUnitId).lean() : null;
      unitId = unit._id;
      scopeId = unit._id;
      scopeName = [room?.name, parentFlat?.name, unit.name].filter(Boolean).join(' - ');
    } else if (scopeType === 'room') {
      if (!req.body.scopeId) return res.status(400).json({ error: 'Room ID is required for room invoice' });
      const room = await Room.findById(req.body.scopeId).lean();
      if (!room) return res.status(404).json({ error: 'Room not found' });
      roomId = room._id;
      scopeId = room._id;
      scopeName = room.name;
    }

    const summary = await computeScopeSummary({ projectId: project._id, roomId, unitId });
    const settings = await getOrCreateSettings();

    const seq = settings.nextInvoiceSeq || 1;
    const invoiceNumber = `${settings.invoicePrefix || 'INV-'}${String(seq).padStart(4, '0')}`;
    settings.nextInvoiceSeq = seq + 1;
    await settings.save();

    const netPayable = summary.totals.netPayable;
    const totalPaid = scopeType === 'project' ? summary.totals.totalPaid : 0;
    const balance = Math.max(0, netPayable - totalPaid);
    const status =
      totalPaid >= netPayable && netPayable > 0
        ? 'Paid'
        : totalPaid > 0
        ? 'Partially Paid'
        : 'Issued';

    const invoice = await Invoice.create({
      projectId: project._id,
      customerId: summary.customer._id,
      invoiceNumber,
      documentType,
      scopeType,
      scopeId,
      scopeName,
      billDate: req.body.billDate ? new Date(req.body.billDate) : new Date(),
      businessSnapshot: settings.toObject(),
      customerSnapshot: summary.customer,
      projectSnapshot: {
        _id: project._id,
        projectNumber: project.projectNumber,
        projectName: project.projectName,
        siteAddress: project.siteAddress,
        hierarchyMode: project.hierarchyMode || 'floor',
        calculationMode: project.calculationMode,
        amountRounding: project.amountRounding,
      },
      calculationMethodSnapshot: project.calculationMode || 'exact_inches',
      amountRoundingSnapshot: project.amountRounding || 'nearest',
      roomsSnapshot: summary.rooms,
      categorySummarySnapshot: summary.categorySummary,
      extraChargesSnapshot: summary.extraCharges,
      subtotal: summary.totals.categoriesSubtotal,
      extraChargesTotal: summary.totals.extraChargesTotal,
      discountAmount: summary.totals.discountAmount,
      taxAmount: summary.totals.taxAmount,
      netPayable,
      totalPaidSnapshot: totalPaid,
      balanceSnapshot: balance,
      status,
      notes: req.body.notes || project.notes || '',
    });

    await recordAudit({
      entityType: 'Invoice',
      entityId: invoice._id,
      projectId: project._id,
      action: 'CREATE',
      summary: `Generated ${documentType} ${invoiceNumber} (${scopeType}: ${scopeName}) for Rs. ${netPayable}`,
      req,
    });

    return res.status(201).json(invoice);
  } catch (err) {
    return next(err);
  }
});

router.get('/invoices/:invoiceId/pdf', async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.invoiceId).lean();
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const titleMap = {
      Estimate: 'ESTIMATE / QUOTATION',
      'Measurement Sheet': 'MEASUREMENT SHEET',
      Invoice: 'BILL / INVOICE',
    };

    return streamBillingPdf(
      res,
      {
        title: titleMap[invoice.documentType] || 'BILL / INVOICE',
        documentNumber: invoice.invoiceNumber,
        billDate: invoice.billDate,
        scopeLabel:
          invoice.scopeType === 'project'
            ? 'Full Consolidated Project'
            : invoice.scopeType === 'room'
            ? `${invoice.projectSnapshot?.hierarchyMode === 'project' ? 'FLOOR / AREA' : 'FLAT / ROOM'}: ${invoice.scopeName}`
            : invoice.scopeType === 'flat'
            ? `FLAT / ROOM: ${invoice.scopeName}`
            : `WINDOW / WALL: ${invoice.scopeName}`,
        business: invoice.businessSnapshot,
        customer: invoice.customerSnapshot,
        project: invoice.projectSnapshot,
        categorySummary: invoice.categorySummarySnapshot,
        extraCharges: invoice.extraChargesSnapshot,
        totals: {
          categoriesSubtotal: invoice.subtotal,
          extraChargesTotal: invoice.extraChargesTotal,
          grossTotal: invoice.subtotal + invoice.extraChargesTotal,
          discountAmount: invoice.discountAmount,
          taxAmount: invoice.taxAmount,
          netPayable: invoice.netPayable,
          totalPaid: invoice.totalPaidSnapshot,
          remainingBalance: invoice.balanceSnapshot,
        },
        rooms: invoice.roomsSnapshot,
        includePayments: invoice.scopeType === 'project',
        notes: invoice.notes,
      },
      `${invoice.invoiceNumber}.pdf`
    );
  } catch (err) {
    return next(err);
  }
});

// --- PAYMENTS ---

async function syncProjectInvoiceBalances(projectId) {
  const summary = await computeScopeSummary({ projectId });
  const projectInvoices = await Invoice.find({ projectId, scopeType: 'project', status: { $ne: 'Void' } });
  for (const inv of projectInvoices) {
    const paid = summary.totals.totalPaid;
    inv.totalPaidSnapshot = paid;
    inv.balanceSnapshot = inv.netPayable - paid;
    inv.status =
      paid >= inv.netPayable && inv.netPayable > 0
        ? 'Paid'
        : paid > 0
        ? 'Partially Paid'
        : 'Issued';
    await inv.save();
  }
  return summary;
}

router.post('/projects/:projectId/payments', async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.projectId, isDeleted: false });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Payment amount must be greater than 0' });
    }

    const payment = await Payment.create({
      projectId: project._id,
      invoiceId: req.body.invoiceId || null,
      amount,
      paymentDate: req.body.paymentDate ? new Date(req.body.paymentDate) : new Date(),
      paymentMode: req.body.paymentMode || 'Cash',
      reference: String(req.body.reference || '').trim(),
      note: String(req.body.note || '').trim(),
    });

    await recordAudit({
      entityType: 'Payment',
      entityId: payment._id,
      projectId: project._id,
      action: 'CREATE',
      summary: `Recorded payment of Rs. ${amount} via ${payment.paymentMode}`,
      req,
    });

    const summary = await syncProjectInvoiceBalances(project._id);
    return res.status(201).json({ payment, summary });
  } catch (err) {
    return next(err);
  }
});

router.post('/invoices/:invoiceId/payments', async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.invoiceId);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Payment amount must be greater than 0' });
    }

    const payment = await Payment.create({
      projectId: invoice.projectId,
      invoiceId: invoice._id,
      amount,
      paymentDate: req.body.paymentDate ? new Date(req.body.paymentDate) : new Date(),
      paymentMode: req.body.paymentMode || 'Cash',
      reference: String(req.body.reference || '').trim(),
      note: String(req.body.note || '').trim(),
    });

    await recordAudit({
      entityType: 'Payment',
      entityId: payment._id,
      projectId: invoice.projectId,
      action: 'CREATE',
      summary: `Recorded payment of Rs. ${amount} against ${invoice.invoiceNumber}`,
      req,
    });

    const summary = await syncProjectInvoiceBalances(invoice.projectId);
    return res.status(201).json({ payment, summary });
  } catch (err) {
    return next(err);
  }
});

router.patch('/payments/:id', async (req, res, next) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, isDeleted: false });
    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    const prevAmount = payment.amount;
    if (req.body.amount !== undefined) {
      const amt = Number(req.body.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        return res.status(400).json({ error: 'Payment amount must be greater than 0' });
      }
      payment.amount = amt;
    }
    if (req.body.paymentDate) payment.paymentDate = new Date(req.body.paymentDate);
    if (req.body.paymentMode) payment.paymentMode = req.body.paymentMode;
    if (req.body.reference !== undefined) payment.reference = String(req.body.reference).trim();
    if (req.body.note !== undefined) payment.note = String(req.body.note).trim();

    await payment.save();
    await recordAudit({
      entityType: 'Payment',
      entityId: payment._id,
      projectId: payment.projectId,
      action: 'UPDATE',
      summary: `Updated payment from Rs. ${prevAmount} to Rs. ${payment.amount}`,
      req,
    });

    const summary = await syncProjectInvoiceBalances(payment.projectId);
    return res.json({ payment, summary });
  } catch (err) {
    return next(err);
  }
});

router.delete('/payments/:id', async (req, res, next) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, isDeleted: false });
    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    payment.isDeleted = true;
    await payment.save();

    await recordAudit({
      entityType: 'Payment',
      entityId: payment._id,
      projectId: payment.projectId,
      action: 'DELETE',
      summary: `Deleted payment of Rs. ${payment.amount} (${payment.paymentMode})`,
      req,
    });

    const summary = await syncProjectInvoiceBalances(payment.projectId);
    return res.json({ deleted: true, summary });
  } catch (err) {
    return next(err);
  }
});

export default router;
