import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFeetInches,
  computeMeasurementRow,
  recalculateMeasurementGroup,
  computeExtraCharge,
} from '../src/utils/measurementMath.js';

test('parseFeetInches handles 2.9 and 4.10 properly as strings', () => {
  const p1 = parseFeetInches('2.9');
  assert.equal(p1.valid, true);
  assert.equal(p1.feet, 2);
  assert.equal(p1.inches, 9);
  assert.equal(p1.totalInches, 33);
  assert.equal(p1.decimalFeetExact, 2.75);

  const p2 = parseFeetInches('4.10');
  assert.equal(p2.valid, true);
  assert.equal(p2.feet, 4);
  assert.equal(p2.inches, 10);
  assert.equal(p2.totalInches, 58);
  assert.equal(p2.decimalFeetTrunc2, 4.83);
});

test('parseFeetInches rejects inches above 11', () => {
  const invalid = parseFeetInches('2.12');
  assert.equal(invalid.valid, false);
  assert.match(invalid.error, /0 to 11/);
});

test('SRS confirmed example: 2.9 x 3 Nag = 8.25 in both modes', () => {
  const exact = computeMeasurementRow(
    { lengthInput: '2.9', widthInput: '1', nag: 3 },
    'feet_inches_nag',
    60,
    { calculationMode: 'exact_inches', amountRounding: 'nearest' }
  );
  assert.equal(exact.valid, true);
  assert.equal(exact.computedQuantity, 8.25);
  assert.equal(exact.computedAmount, 495);

  const notebook = computeMeasurementRow(
    { lengthInput: '2.9', widthInput: '1', nag: 3 },
    'feet_inches_nag',
    60,
    { calculationMode: 'notebook_truncate', amountRounding: 'floor' }
  );
  assert.equal(notebook.valid, true);
  assert.equal(notebook.computedQuantity, 8.25);
  assert.equal(notebook.computedAmount, 495);
});

test('SRS section 8.2 category sum: 2.9x3 + 4.0x2 + 5.6x1 = 21.75 * 60 = 1305', () => {
  const group = {
    calculationTypeSnapshot: 'feet_inches_nag',
    rateSnapshot: 60,
    rows: [
      { lengthInput: '2.9', nag: 3 },
      { lengthInput: '4.0', nag: 2 },
      { lengthInput: '5.6', nag: 1 },
    ],
  };
  const recalc = recalculateMeasurementGroup(group, { calculationMode: 'exact_inches' });
  assert.equal(recalc.categoryTotal, 21.75);
  assert.equal(recalc.amountTotal, 1305);
});

test('Notebook truncate mode reproduces Mr. Umesh Jagwani PDF math accurately', () => {
  const opts = { calculationMode: 'notebook_truncate', amountRounding: 'floor' };

  // Page 1 Window 2: 4.10 x 1 = 3 no -> 14.49
  const r1 = computeMeasurementRow({ lengthInput: '4.10', nag: 3 }, 'feet_inches_nag', 65, opts);
  assert.equal(r1.computedQuantity, 14.49);

  // Page 1 Window 2 Patti: 5.4 x 1 = 2 no -> 10.66
  const r2 = computeMeasurementRow({ lengthInput: '5.4', nag: 2 }, 'feet_inches_nag', 65, opts);
  assert.equal(r2.computedQuantity, 10.66);

  // Page 4 Wall (18x12): 13.9 x 2.8 -> 36.57
  const r3 = computeMeasurementRow(
    { lengthInput: '13.9', widthInput: '2.8', nag: 1 },
    'length_width',
    23,
    opts
  );
  assert.equal(r3.computedQuantity, 36.57);

  // Page 4 Deduction: 3 x 3 -> -9
  const r4 = computeMeasurementRow(
    { lengthInput: '3', widthInput: '3', nag: 1, isDeduction: true },
    'length_width',
    23,
    opts
  );
  assert.equal(r4.computedQuantity, -9);
});

test('Extra charges compute Mistri+Kuli, 10% lifting charge, and fixed Marble repolishing', () => {
  const mistri = computeExtraCharge(
    { chargeType: 'quantity_rate', quantity: 3, rate: 2000 },
    {},
    0
  );
  assert.equal(mistri, 6000);

  const lifting = computeExtraCharge(
    { chargeType: 'percentage', percentage: 10, baseType: 'manual_base', manualBaseAmount: 84800 },
    {},
    0
  );
  assert.equal(lifting, 8480);

  const polish = computeExtraCharge({ chargeType: 'fixed', fixedAmount: 70000 }, {}, 0);
  assert.equal(polish, 70000);
});
