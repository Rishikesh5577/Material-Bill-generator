import bcrypt from 'bcryptjs';
import { BusinessSettings } from '../../src/models/BusinessSettings.js';
import { User } from '../../src/models/User.js';
import { Category } from '../../src/models/Category.js';
import { Customer } from '../../src/models/Customer.js';
import { Project } from '../../src/models/Project.js';
import { Room } from '../../src/models/Room.js';
import { Unit } from '../../src/models/Unit.js';
import { MeasurementGroup } from '../../src/models/MeasurementGroup.js';
import { Payment } from '../../src/models/Payment.js';
import { recalculateMeasurementGroup } from '../../src/utils/measurementMath.js';

export const DEFAULT_CATEGORIES = [
  {
    name: 'Full Body (FB)',
    code: 'FB',
    marathiLabel: 'फुल बॉडी',
    calculationType: 'feet_inches_nag',
    defaultRate: 65,
    unitLabel: 'ft',
    includeInNewUnits: true,
    showWidthField: false,
    color: '#1E3A8A',
    sortOrder: 1,
  },
  {
    name: 'Atti / Patti',
    code: 'PATTI',
    marathiLabel: 'अट्टी / पट्टी',
    calculationType: 'feet_inches_nag',
    defaultRate: 65,
    unitLabel: 'ft',
    includeInNewUnits: false,
    showWidthField: false,
    color: '#0369A1',
    sortOrder: 2,
  },
  {
    name: 'Chappas',
    code: 'CHPS',
    marathiLabel: 'चप्पस',
    calculationType: 'feet_inches_nag',
    defaultRate: 60,
    unitLabel: 'ft',
    includeInNewUnits: true,
    showWidthField: false,
    color: '#7C3AED',
    sortOrder: 3,
  },
  {
    name: 'Polish',
    code: 'POL',
    marathiLabel: 'पॉलिश',
    calculationType: 'feet_inches_nag',
    defaultRate: 40,
    unitLabel: 'ft',
    includeInNewUnits: true,
    showWidthField: false,
    color: '#059669',
    sortOrder: 4,
  },
  {
    name: "L' Groove",
    code: 'LGRV',
    marathiLabel: 'एल ग्रूव्ह',
    calculationType: 'feet_inches_nag',
    defaultRate: 60,
    unitLabel: 'ft',
    includeInNewUnits: true,
    showWidthField: false,
    color: '#D97706',
    sortOrder: 5,
  },
  {
    name: 'Wall (4x2)',
    code: 'W4X2',
    marathiLabel: 'वॉल टाईल (4x2)',
    calculationType: 'length_width',
    defaultRate: 28,
    unitLabel: 'sq.ft',
    includeInNewUnits: false,
    showWidthField: true,
    color: '#0F766E',
    sortOrder: 6,
  },
  {
    name: 'Floor (4x2)',
    code: 'F4X2',
    marathiLabel: 'फ्लोअर टाईल (4x2)',
    calculationType: 'length_width',
    defaultRate: 22,
    unitLabel: 'sq.ft',
    includeInNewUnits: false,
    showWidthField: true,
    color: '#0F766E',
    sortOrder: 7,
  },
  {
    name: 'Floor (2x2)',
    code: 'F2X2',
    marathiLabel: 'फ्लोअर टाईल (2x2)',
    calculationType: 'length_width',
    defaultRate: 18,
    unitLabel: 'sq.ft',
    includeInNewUnits: false,
    showWidthField: true,
    color: '#0D9488',
    sortOrder: 8,
  },
  {
    name: 'Wall (18x12)',
    code: 'W18X12',
    marathiLabel: 'वॉल टाईल (18x12)',
    calculationType: 'length_width',
    defaultRate: 23,
    unitLabel: 'sq.ft',
    includeInNewUnits: false,
    showWidthField: true,
    color: '#0D9488',
    sortOrder: 9,
  },
  {
    name: 'Tiles (32x64)',
    code: 'T32X64',
    marathiLabel: 'टाईल्स (32x64)',
    calculationType: 'length_width',
    defaultRate: 42,
    unitLabel: 'sq.ft',
    includeInNewUnits: false,
    showWidthField: true,
    color: '#4338CA',
    sortOrder: 10,
  },
  {
    name: 'Wall (12"x3")',
    code: 'W12X3',
    marathiLabel: 'वॉल (12"x3")',
    calculationType: 'length_width',
    defaultRate: 70,
    unitLabel: 'sq.ft',
    includeInNewUnits: false,
    showWidthField: true,
    color: '#4F46E5',
    sortOrder: 11,
  },
  {
    name: 'Floor (8"x8")',
    code: 'F8X8',
    marathiLabel: 'फ्लोअर (8"x8")',
    calculationType: 'length_width',
    defaultRate: 70,
    unitLabel: 'sq.ft',
    includeInNewUnits: false,
    showWidthField: true,
    color: '#4F46E5',
    sortOrder: 12,
  },
  {
    name: 'Tap Holes',
    code: 'TAPH',
    marathiLabel: 'टॅप होल',
    calculationType: 'quantity_rate',
    defaultRate: 40,
    unitLabel: 'no',
    includeInNewUnits: false,
    showWidthField: false,
    color: '#BE123C',
    sortOrder: 13,
  },
  {
    name: 'Drain Jali',
    code: 'JALI',
    marathiLabel: 'ड्रेन जाळी',
    calculationType: 'quantity_rate',
    defaultRate: 250,
    unitLabel: 'no',
    includeInNewUnits: false,
    showWidthField: false,
    color: '#BE123C',
    sortOrder: 14,
  },
  {
    name: 'Gotti Holes',
    code: 'GOTTI',
    marathiLabel: 'गोट्टी होल',
    calculationType: 'quantity_rate',
    defaultRate: 150,
    unitLabel: 'no',
    includeInNewUnits: false,
    showWidthField: false,
    color: '#BE123C',
    sortOrder: 15,
  },
];

export async function ensureBaseSeed() {
  let settings = await BusinessSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await BusinessSettings.create({ key: 'default' });
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const passwordHash = await bcrypt.hash('owner123', 10);
    await User.create({
      name: 'Owner',
      username: 'owner',
      passwordHash,
      role: 'admin',
    });
  }

  const catCount = await Category.countDocuments();
  if (catCount === 0) {
    await Category.insertMany(DEFAULT_CATEGORIES);
  }
}

/**
 * Seeds a complete, realistic sample project based on "Mr. Umesh Jagwani (Bill No 1)"
 * when the database has no customers yet.
 */
export async function seedSampleBillIfEmpty() {
  await ensureBaseSeed();
  const existingCustomer = await Customer.findOne();
  if (existingCustomer) return null;

  const categories = await Category.find().lean();
  const catByName = new Map(categories.map((c) => [c.name, c]));

  const customer = await Customer.create({
    name: 'Mr. Umesh Jagwani',
    mobile: '9822000000',
    address: 'Sample Site Address',
    notes: 'Sample project loaded from Bill No. 1 register',
  });

  const project = await Project.create({
    customerId: customer._id,
    projectNumber: 'BILL-001',
    projectName: 'Bill No 1 - Full Body Windows & Bathrooms',
    siteAddress: 'Mr. Umesh Jagwani Residence',
    billDate: new Date(),
    status: 'In Progress',
    calculationMode: 'notebook_truncate',
    amountRounding: 'floor',
    categoryRates: categories.map((c) => ({
      categoryId: c._id,
      categoryName: c.name,
      rate: c.defaultRate,
    })),
    extraCharges: [
      {
        title: 'Mistri + Kuli',
        chargeType: 'quantity_rate',
        quantity: 3,
        rate: 2000,
        computedAmount: 6000,
        note: 'Site crew charges',
      },
      {
        title: '10% lifting chrg',
        chargeType: 'percentage',
        percentage: 10,
        baseType: 'manual_base',
        manualBaseAmount: 84800,
        computedAmount: 8480,
        note: 'Material lifting charge',
      },
      {
        title: 'Marble repolishing',
        chargeType: 'fixed',
        fixedAmount: 70000,
        computedAmount: 70000,
        note: 'Full floor marble repolishing',
      },
    ],
    notes: 'Sample bill digitized from handwritten register (Bill No 1).',
  });

  await BusinessSettings.updateOne({ key: 'default' }, { nextProjectSeq: 2 });

  const calcOptions = { calculationMode: 'notebook_truncate', amountRounding: 'floor' };

  async function addRoomWithUnits(roomName, sortOrder, unitsSpec) {
    const room = await Room.create({ projectId: project._id, name: roomName, sortOrder });
    for (let uIdx = 0; uIdx < unitsSpec.length; uIdx++) {
      const uSpec = unitsSpec[uIdx];
      const unit = await Unit.create({
        projectId: project._id,
        roomId: room._id,
        name: uSpec.name,
        unitType: uSpec.unitType || 'Window',
        sortOrder: uIdx + 1,
      });
      for (let gIdx = 0; gIdx < uSpec.groups.length; gIdx++) {
        const gSpec = uSpec.groups[gIdx];
        const cat = catByName.get(gSpec.category);
        if (!cat) continue;
        const baseGroup = {
          projectId: project._id,
          roomId: room._id,
          unitId: unit._id,
          categoryId: cat._id,
          categoryNameSnapshot: cat.name,
          calculationTypeSnapshot: cat.calculationType,
          unitLabelSnapshot: cat.unitLabel,
          rateSnapshot: cat.defaultRate,
          rows: gSpec.rows.map((r, rIdx) => ({ ...r, sortOrder: rIdx + 1 })),
          sortOrder: gIdx + 1,
        };
        const recalc = recalculateMeasurementGroup(baseGroup, calcOptions);
        await MeasurementGroup.create({
          ...baseGroup,
          rows: recalc.rows,
          categoryTotal: recalc.categoryTotal,
          amountTotal: recalc.amountTotal,
        });
      }
    }
  }

  await addRoomWithUnits('Full body Windows', 1, [
    {
      name: 'Window 1',
      unitType: 'Window',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB', lengthInput: '2.9', widthInput: '1', nag: 3 },
            { label: 'FB', lengthInput: '4', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '3.3', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '4.6', widthInput: '1', nag: 2 },
          ],
        },
        {
          category: 'Chappas',
          rows: [
            { label: 'Patti', lengthInput: '3.3', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '4.6', widthInput: '1', nag: 2 },
          ],
        },
        {
          category: 'Polish',
          rows: [
            { label: 'Patti', lengthInput: '3.3', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '4.6', widthInput: '1', nag: 2 },
            { label: 'FB', lengthInput: '2.9', widthInput: '1', nag: 7 },
            { label: 'FB', lengthInput: '4', widthInput: '1', nag: 6 },
          ],
        },
        {
          category: "L' Groove",
          rows: [
            { label: 'Groove', lengthInput: '2.9', widthInput: '1', nag: 2 },
            { label: 'Groove', lengthInput: '4', widthInput: '1', nag: 2 },
          ],
        },
      ],
    },
    {
      name: 'Window 2',
      unitType: 'Window',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB', lengthInput: '4.10', widthInput: '1', nag: 3 },
            { label: 'FB', lengthInput: '4', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '5.4', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '4.6', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 19.66 }] },
        { category: 'Polish', rows: [{ label: 'Polish', manualValue: 77.47 }] },
        { category: "L' Groove", rows: [{ label: 'Groove', manualValue: 17.66 }] },
      ],
    },
    {
      name: 'Window 3',
      unitType: 'Window',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB', lengthInput: '5.9', widthInput: '1', nag: 3 },
            { label: 'FB', lengthInput: '3.9', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '6.3', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '4.3', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 21 }] },
        { category: 'Polish', rows: [{ label: 'Polish', manualValue: 83.75 }] },
        { category: "L' Groove", rows: [{ label: 'Groove', manualValue: 19 }] },
      ],
    },
    {
      name: 'Window 4 (L-type)',
      unitType: 'Window',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB', lengthInput: '10.10', widthInput: '1', nag: 3 },
            { label: 'FB', lengthInput: '5.6', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '11.4', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '6', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 23.33 }] },
        { category: 'Polish', rows: [{ label: 'Polish', manualValue: 132 }] },
        { category: "L' Groove", rows: [{ label: 'Groove', manualValue: 32.66 }] },
      ],
    },
  ]);

  await addRoomWithUnits("Sister's Room", 2, [
    {
      name: 'Window',
      unitType: 'Window',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB', lengthInput: '9', widthInput: '1', nag: 3 },
            { label: 'FB', lengthInput: '5.4', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '9.6', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '5.10', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 19 }] },
        { category: 'Polish', rows: [{ label: 'Polish', manualValue: 113.98 }] },
        { category: "L' Groove", rows: [{ label: 'Groove', manualValue: 28.66 }] },
      ],
    },
  ]);

  await addRoomWithUnits('Kids Room', 3, [
    {
      name: 'Window',
      unitType: 'Window',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB', lengthInput: '10.2', widthInput: '1', nag: 3 },
            { label: 'FB', lengthInput: '5.6', widthInput: '1', nag: 2, note: '5.5 written as 11' },
            { label: 'Patti', lengthInput: '10.8', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '5.11', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 21.32 }] },
        { category: 'Polish', rows: [{ label: 'Polish', manualValue: 124 }] },
        { category: "L' Groove", rows: [{ label: 'Groove', manualValue: 31.14 }] },
      ],
    },
  ]);

  await addRoomWithUnits('Master Room', 4, [
    {
      name: 'Window',
      unitType: 'Window',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB', lengthInput: '12.6', widthInput: '1', nag: 3 },
            { label: 'FB', lengthInput: '5.6', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '13', widthInput: '1', nag: 2 },
            { label: 'Patti', lengthInput: '6', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 26 }] },
        { category: 'Polish', rows: [{ label: 'Polish', manualValue: 146 }] },
        { category: "L' Groove", rows: [{ label: 'Groove', manualValue: 36 }] },
      ],
    },
  ]);

  await addRoomWithUnits('Wash area', 5, [
    {
      name: 'Windows, Door Frame & Pattis',
      unitType: 'Door / Patti',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'Window', lengthInput: '14', widthInput: '1', nag: 3 },
            { label: 'Window', lengthInput: '4.6', widthInput: '1', nag: 2 },
            { label: 'Window', lengthInput: '12', widthInput: '1', nag: 1 },
            { label: 'Door frame', lengthInput: '6.9', widthInput: '1', nag: 2 },
            { label: 'Door frame', lengthInput: '3', widthInput: '1', nag: 2 },
            { label: 'Bottom', lengthInput: '6', widthInput: '1', nag: 3 },
            { label: 'Top patti', lengthInput: '3.9', widthInput: '1', nag: 1 },
            { label: 'Machine patti', lengthInput: '4.6', widthInput: '1', nag: 1 },
            { label: 'Cylinder patti', lengthInput: '4', widthInput: '1', nag: 1 },
            { label: 'Base patti', lengthInput: '5.2', widthInput: '1', nag: 1 },
          ],
        },
        {
          category: 'Polish',
          rows: [
            { label: 'Window', lengthInput: '14', widthInput: '1', nag: 5 },
            { label: 'Window', lengthInput: '4.6', widthInput: '1', nag: 4 },
            { label: 'Window', manualValue: 12 },
            { label: 'Door frame', manualValue: 19.5 },
            { label: 'Bottom', manualValue: 12 },
            { label: 'Top patti', lengthInput: '3.9', widthInput: '1', nag: 1 },
            { label: 'Machine patti', lengthInput: '4.6', widthInput: '1', nag: 1 },
            { label: 'Cylinder patti', manualValue: 4 },
            { label: 'Base patti', manualValue: 5.16 },
          ],
        },
      ],
    },
    {
      name: 'Floor & Wall Tiles',
      unitType: 'Wall / Floor',
      groups: [
        {
          category: 'Floor (2x2)',
          rows: [
            { label: 'Floor', lengthInput: '10', widthInput: '6', nag: 1 },
            { label: 'Floor', lengthInput: '3.6', widthInput: '2', nag: 1 },
          ],
        },
        {
          category: 'Wall (18x12)',
          rows: [
            { label: 'Wall', lengthInput: '11.9', widthInput: '8', nag: 1 },
            { label: 'Wall', lengthInput: '8', widthInput: '1', nag: 2 },
            { label: 'Wall', lengthInput: '6', widthInput: '1', nag: 1 },
            { label: 'Wall', lengthInput: '13.9', widthInput: '2.8', nag: 1 },
            { label: 'Wall', lengthInput: '1.9', widthInput: '8.3', nag: 1 },
            { label: 'Wall', lengthInput: '8.3', widthInput: '1', nag: 5 },
            { label: 'Wall', lengthInput: '3.9', widthInput: '8', nag: 1 },
            { label: 'Deduction', lengthInput: '3', widthInput: '3', nag: 1, isDeduction: true },
            { label: 'Khali', lengthInput: '3', widthInput: '1.6', nag: 1 },
          ],
        },
      ],
    },
    {
      name: 'Fridge back',
      unitType: 'Other',
      groups: [
        {
          category: 'Wall (18x12)',
          rows: [
            { label: 'Fridge back', lengthInput: '3.6', widthInput: '7.6', nag: 1 },
            { label: 'Base', lengthInput: '4', widthInput: '2', nag: 1 },
            { label: 'Base', lengthInput: '4', widthInput: '1.6', nag: 1 },
            { label: 'Base', lengthInput: '5.6', widthInput: '2.6', nag: 1 },
            { label: 'Base Tile', lengthInput: '14.3', widthInput: '4.6', nag: 1 },
            { label: 'Base Tile', lengthInput: '3.3', widthInput: '1.6', nag: 1 },
          ],
        },
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'Base patti', lengthInput: '13', widthInput: '1', nag: 1 },
            { label: 'Patti', manualValue: 19.25 },
          ],
        },
        {
          category: 'Polish',
          rows: [
            { label: 'Base patti', manualValue: 13 },
            { label: 'Patti', manualValue: 19.25 },
          ],
        },
      ],
    },
  ]);

  await addRoomWithUnits('Common Bathroom', 6, [
    {
      name: 'Door Frame, Bottom & Ventilator',
      unitType: 'Washroom',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB Door frame', lengthInput: '6.8', widthInput: '1', nag: 2 },
            { label: 'FB Door frame', lengthInput: '2.9', widthInput: '1', nag: 2 },
            { label: 'Bottom', lengthInput: '4.6', widthInput: '1', nag: 3 },
            { label: 'Ventilator', lengthInput: '3.9', widthInput: '1', nag: 2 },
            { label: 'Ventilator', lengthInput: '2.9', widthInput: '1', nag: 2 },
            { label: 'Ventilator', lengthInput: '2.9', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 9 }] },
        {
          category: 'Polish',
          rows: [
            { label: 'Door frame', manualValue: 18.82 },
            { label: 'Bottom', manualValue: 9 },
            { label: 'Ventilator', lengthInput: '3.9', widthInput: '1', nag: 4 },
            { label: 'Ventilator', lengthInput: '2.9', widthInput: '1', nag: 7 },
          ],
        },
        { category: "L' Groove", rows: [{ label: 'Groove', lengthInput: '2.9', widthInput: '1', nag: 1 }] },
      ],
    },
    {
      name: 'Wall, Floor & Holes',
      unitType: 'Wall / Floor',
      groups: [
        {
          category: 'Wall (4x2)',
          rows: [
            { label: 'Wall', lengthInput: '25.3', widthInput: '8', nag: 1 },
            { label: 'Deduction', manualValue: 10, isDeduction: true, note: '3.9 x 2.9 rounded' },
            { label: 'Wall', lengthInput: '3', widthInput: '1.3', nag: 1 },
          ],
        },
        {
          category: 'Floor (4x2)',
          rows: [
            { label: 'Floor', lengthInput: '4', widthInput: '4.9', nag: 1 },
            { label: 'Floor', lengthInput: '6.3', widthInput: '4', nag: 1 },
          ],
        },
        { category: 'Tap Holes', rows: [{ label: 'Tap Holes', nag: 10 }] },
      ],
    },
  ]);

  await addRoomWithUnits("Sister's Washroom", 7, [
    {
      name: 'Door Frame, Niche & Ventilator',
      unitType: 'Washroom',
      groups: [
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'FB Door frame', lengthInput: '6.8', widthInput: '1', nag: 2 },
            { label: 'FB Door frame', lengthInput: '2.9', widthInput: '1', nag: 2 },
            { label: 'Bottom', lengthInput: '5', widthInput: '1', nag: 3 },
            { label: 'Ventilator', lengthInput: '3.6', widthInput: '1', nag: 3 },
            { label: 'Ventilator', lengthInput: '2.9', widthInput: '1', nag: 2 },
            { label: 'Niche', lengthInput: '2', widthInput: '1', nag: 2 },
            { label: 'Niche', lengthInput: '1', widthInput: '1', nag: 2 },
            { label: 'Niche', lengthInput: '2', widthInput: '1', nag: 1 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 10 }] },
        {
          category: 'Polish',
          rows: [
            { label: 'Door frame', manualValue: 18.82 },
            { label: 'Bottom', manualValue: 10 },
            { label: 'Ventilator', manualValue: 25 },
            { label: 'Niche', manualValue: 6 },
          ],
        },
      ],
    },
    {
      name: 'Wall, Floor & Holes',
      unitType: 'Wall / Floor',
      groups: [
        {
          category: 'Wall (4x2)',
          rows: [
            { label: 'Wall', lengthInput: '26.6', widthInput: '8', nag: 1 },
            { label: 'Deduction', manualValue: 9.6, isDeduction: true, note: '3.6 x 2.9' },
            { label: 'Deduction', lengthInput: '2', widthInput: '1', nag: 1, isDeduction: true },
            { label: 'Deduction', manualValue: 18, isDeduction: true, note: '6.8 x 2.9' },
          ],
        },
        { category: 'Floor (4x2)', rows: [{ label: 'Floor', lengthInput: '8.3', widthInput: '5', nag: 1 }] },
        { category: 'Tap Holes', rows: [{ label: 'Tap Holes', nag: 12 }] },
        { category: 'Gotti Holes', rows: [{ label: 'Gotti Hole', nag: 6 }] },
      ],
    },
  ]);

  await addRoomWithUnits('Master Washroom', 8, [
    {
      name: 'Tiles, Door Frame & Niche',
      unitType: 'Washroom',
      groups: [
        { category: 'Wall (12"x3")', rows: [{ label: 'Wall', lengthInput: '7.9', widthInput: '8', nag: 1 }] },
        {
          category: 'Tiles (32x64)',
          rows: [
            { label: 'Wall (32x64)', lengthInput: '18.9', widthInput: '8', nag: 1 },
            { label: 'Deduction', lengthInput: '2.9', widthInput: '1', nag: 1, isDeduction: true },
            { label: 'Deduction', manualValue: 4.8, isDeduction: true, note: '2.9 x 1.9' },
            { label: 'Deduction', manualValue: 17, isDeduction: true, note: '6.8 x 2.8' },
            { label: 'Tile (32x64)', lengthInput: '2.6', widthInput: '1', nag: 2 },
          ],
        },
        { category: 'Floor (8"x8")', rows: [{ label: 'Floor', lengthInput: '7.9', widthInput: '5.6', nag: 1 }] },
        {
          category: 'Full Body (FB)',
          rows: [
            { label: 'Bottom', lengthInput: '5.6', widthInput: '1', nag: 3 },
            { label: 'Door frame', lengthInput: '6.8', widthInput: '1', nag: 2 },
            { label: 'Door frame', lengthInput: '2.8', widthInput: '1', nag: 2 },
            { label: 'Ventilator', lengthInput: '2.9', widthInput: '1', nag: 2 },
            { label: 'Ventilator', lengthInput: '1.9', widthInput: '1', nag: 2 },
            { label: 'Niche', lengthInput: '2.9', widthInput: '1', nag: 3 },
            { label: 'Niche', lengthInput: '1', widthInput: '1', nag: 2 },
            { label: 'Top', lengthInput: '2.8', widthInput: '1', nag: 1 },
          ],
        },
        { category: 'Chappas', rows: [{ label: 'Chappas', manualValue: 11 }] },
        {
          category: 'Polish',
          rows: [
            { label: 'Bottom', manualValue: 11 },
            { label: 'Door frame', manualValue: 18.64 },
            { label: 'Ventilator', manualValue: 18 },
            { label: 'Niche', manualValue: 7.5 },
            { label: 'Top', manualValue: 3.66 },
          ],
        },
        { category: 'Tap Holes', rows: [{ label: 'Tap Holes', nag: 10 }] },
        { category: 'Drain Jali', rows: [{ label: 'Drain Jali', nag: 7 }] },
      ],
    },
  ]);

  await Payment.create({
    projectId: project._id,
    amount: 175000,
    paymentDate: new Date(),
    paymentMode: 'Cash',
    reference: 'Bill No 1 Partial Payment',
    note: 'Partial payment received',
  });

  return project;
}
