import express from 'express';
import { Customer } from '../models/Customer.js';
import { Project } from '../models/Project.js';
import { Payment } from '../models/Payment.js';
import { computeScopeSummary } from '../services/summaryService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

async function enrichCustomersWithTotals(customers) {
  if (customers.length === 0) return [];
  const customerIds = customers.map((c) => c._id);
  const projects = await Project.find({
    isDeleted: false,
    customerId: { $in: customerIds },
  }).lean();

  const projectsByCustomer = new Map();
  for (const p of projects) {
    const k = String(p.customerId);
    if (!projectsByCustomer.has(k)) projectsByCustomer.set(k, []);
    projectsByCustomer.get(k).push(p);
  }

  return Promise.all(
    customers.map(async (c) => {
      const custProjects = projectsByCustomer.get(String(c._id)) || [];
      let totalBilled = 0;
      let totalPaid = 0;
      for (const p of custProjects) {
        try {
          const summary = await computeScopeSummary({ projectId: p._id });
          totalBilled += summary.totals.netPayable;
          totalPaid += summary.totals.totalPaid;
        } catch {
          // Skip deleted/broken project
        }
      }
      return {
        ...c,
        projectCount: custProjects.length,
        totalBilled,
        totalPaid,
        remainingBalance: totalBilled - totalPaid,
      };
    })
  );
}

router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.q || '').trim();
    const balanceFilter = String(req.query.balanceFilter || 'All').trim();
    const isLite = req.query.lite === 'true';
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));

    const filter = { isDeleted: false };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } },
        { address: { $regex: search, $options: 'i' } },
      ];
    }

    const needsBalanceFilter = balanceFilter === 'Due' || balanceFilter === 'Settled';

    if (hasPagination && !needsBalanceFilter) {
      const totalCount = await Customer.countDocuments(filter);
      const pagedCustomers = await Customer.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();

      const items = isLite ? pagedCustomers : await enrichCustomersWithTotals(pagedCustomers);
      return res.json({
        items,
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      });
    }

    const customers = await Customer.find(filter).sort({ createdAt: -1 }).lean();
    if (isLite && !needsBalanceFilter) {
      return res.json(customers);
    }

    let enriched = await enrichCustomersWithTotals(customers);
    if (balanceFilter === 'Due') {
      enriched = enriched.filter((c) => (Number(c.remainingBalance) || 0) > 0);
    } else if (balanceFilter === 'Settled') {
      enriched = enriched.filter((c) => (Number(c.remainingBalance) || 0) <= 0);
    }

    if (hasPagination) {
      const totalCount = enriched.length;
      const startIdx = (page - 1) * limit;
      return res.json({
        items: enriched.slice(startIdx, startIdx + limit),
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      });
    }

    return res.json(enriched);
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, mobile, address, notes } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Customer name is required' });
    }
    const customer = await Customer.create({
      name: String(name).trim(),
      mobile: String(mobile || '').trim(),
      address: String(address || '').trim(),
      notes: String(notes || '').trim(),
    });
    await recordAudit({
      entityType: 'Customer',
      entityId: customer._id,
      action: 'CREATE',
      summary: `Created customer "${customer.name}"`,
      req,
    });
    return res.status(201).json(customer);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, isDeleted: false }).lean();
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    const projects = await Project.find({ customerId: customer._id, isDeleted: false })
      .sort({ createdAt: -1 })
      .lean();

    const projectsWithTotals = await Promise.all(
      projects.map(async (p) => {
        const summary = await computeScopeSummary({ projectId: p._id });
        return {
          ...p,
          totals: summary.totals,
          roomCount: summary.rooms.length,
        };
      })
    );

    const payments = await Payment.find({
      projectId: { $in: projects.map((p) => p._id) },
      isDeleted: false,
    })
      .sort({ paymentDate: -1 })
      .lean();

    return res.json({ customer, projects: projectsWithTotals, payments });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    const fields = ['name', 'mobile', 'address', 'notes'];
    for (const f of fields) {
      if (req.body[f] !== undefined) customer[f] = String(req.body[f]).trim();
    }
    if (!customer.name) {
      return res.status(400).json({ error: 'Customer name cannot be empty' });
    }
    await customer.save();
    return res.json(customer);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    customer.isDeleted = true;
    await customer.save();
    await recordAudit({
      entityType: 'Customer',
      entityId: customer._id,
      action: 'DELETE',
      summary: `Archived customer "${customer.name}"`,
      req,
    });
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
