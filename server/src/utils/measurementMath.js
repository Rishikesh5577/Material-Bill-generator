/**
 * Authoritative measurement conversion and billing arithmetic helpers.
 * All feet-inches calculations are performed in integer arithmetic to avoid
 * IEEE-754 floating-point precision drift.
 */

export const CALCULATION_TYPES = [
  'feet_inches_nag',
  'length_width',
  'quantity_rate',
  'manual_measurement',
  'manual_amount',
];

export const CALCULATION_MODES = ['exact_inches', 'notebook_truncate'];
export const AMOUNT_ROUNDING_MODES = ['nearest', 'floor', 'exact'];

/**
 * Parse a feet-inches dimension string (e.g. "2.9", "4.10", "13.9", "4", "2'9\"")
 * into { feet, inches, totalInches, formatted }.
 * Note: Input must be parsed as text so "4.10" means 4 ft 10 in, not 4.1.
 */
export function parseFeetInches(rawInput, { allowEmpty = false, defaultValue = null } = {}) {
  if (rawInput === undefined || rawInput === null || String(rawInput).trim() === '') {
    if (allowEmpty && defaultValue !== null) {
      return parseFeetInches(defaultValue);
    }
    return { valid: false, error: 'Measurement is required' };
  }

  let text = String(rawInput).trim();
  // Normalize 2'9" or 2' 9 or 2 9 into 2.9
  text = text.replace(/["”]/g, '').replace(/['’]\s*/g, '.').replace(/\s+/g, '.');

  if (text.startsWith('-')) {
    return {
      valid: false,
      error: 'Use the Deduction (-) toggle instead of entering a negative measurement',
    };
  }

  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) {
    return {
      valid: false,
      error: `Invalid measurement "${rawInput}". Use formats like 2.9 (2 ft 9 in) or 4.10 (4 ft 10 in).`,
    };
  }

  const feet = Number.parseInt(match[1], 10);
  const inchStr = match[2];
  const inches = inchStr !== undefined ? Number.parseInt(inchStr, 10) : 0;

  if (inches < 0 || inches > 11) {
    return {
      valid: false,
      error: `Inches must be 0 to 11 (received .${inchStr}). For 12 inches, add 1 foot instead.`,
    };
  }

  const totalInches = feet * 12 + inches;
  const decimalFeetExact = Math.round(((totalInches / 12) + Number.EPSILON) * 10000) / 10000;
  const decimalFeetTrunc2 = Math.floor((totalInches * 100) / 12) / 100;
  const normalizedInput = inchStr !== undefined ? `${feet}.${inches}` : `${feet}`;

  return {
    valid: true,
    feet,
    inches,
    totalInches,
    decimalFeetExact,
    decimalFeetTrunc2,
    normalizedInput,
    formatted: `${feet}' ${inches}"`,
  };
}

/**
 * Round a currency amount using the configured business/project rounding rule.
 */
export function roundCurrency(amount, roundingMode = 'nearest') {
  const num = Number(amount) || 0;
  if (roundingMode === 'floor') {
    return num >= 0 ? Math.floor(num + 1e-9) : Math.ceil(num - 1e-9);
  }
  if (roundingMode === 'exact') {
    return Math.round((num + Number.EPSILON) * 100) / 100;
  }
  return Math.round(num + (num >= 0 ? Number.EPSILON : -Number.EPSILON));
}

/**
 * Round a measurement quantity to 2 decimal places according to the calculation mode.
 */
export function roundMeasurement(value, calculationMode = 'exact_inches') {
  const num = Number(value) || 0;
  if (calculationMode === 'notebook_truncate') {
    return (num >= 0 ? Math.floor(num * 100 + 1e-9) : Math.ceil(num * 100 - 1e-9)) / 100;
  }
  return Math.round((num + (num >= 0 ? Number.EPSILON : -Number.EPSILON)) * 100) / 100;
}

/**
 * Compute authoritative row result and monetary amount from raw row inputs.
 */
export function computeMeasurementRow(
  rowInput,
  calculationType,
  rate = 0,
  { calculationMode = 'exact_inches', amountRounding = 'nearest' } = {}
) {
  const sign = rowInput.isDeduction ? -1 : 1;
  const safeRate = Number(rate) || 0;

  if (!CALCULATION_TYPES.includes(calculationType)) {
    return { valid: false, error: `Unsupported calculation type: ${calculationType}` };
  }

  if (calculationType === 'feet_inches_nag' || calculationType === 'length_width') {
    const lengthParsed = parseFeetInches(rowInput.lengthInput);
    if (!lengthParsed.valid) {
      return { valid: false, error: `Length: ${lengthParsed.error}` };
    }

    const defaultWidth = calculationType === 'feet_inches_nag' ? '1' : null;
    const widthParsed = parseFeetInches(rowInput.widthInput, {
      allowEmpty: calculationType === 'feet_inches_nag',
      defaultValue: defaultWidth,
    });
    if (!widthParsed.valid) {
      return { valid: false, error: `Width: ${widthParsed.error}` };
    }

    const rawNag =
      rowInput.nag === undefined || rowInput.nag === null || rowInput.nag === ''
        ? 1
        : Number(rowInput.nag);
    if (!Number.isFinite(rawNag) || rawNag < 0) {
      return { valid: false, error: 'Nag / Quantity must be a non-negative number' };
    }

    let computedQuantity;
    if (calculationMode === 'notebook_truncate') {
      // Pre-truncate each dimension to 2 decimals using exact integer hundredths
      const lenH = Math.floor((lengthParsed.totalInches * 100) / 12);
      const widH = Math.floor((widthParsed.totalInches * 100) / 12);
      const nagScaled = Math.round(rawNag * 1000);
      const rawScaled = (lenH * widH * nagScaled) / 10000000;
      computedQuantity = sign * (Math.floor(rawScaled * 100 + 1e-9) / 100);
    } else {
      const exactArea = ((lengthParsed.totalInches * widthParsed.totalInches) / 144) * rawNag;
      computedQuantity = sign * (Math.round((exactArea + Number.EPSILON) * 100) / 100);
    }

    const computedAmount = roundCurrency(computedQuantity * safeRate, amountRounding);
    return {
      valid: true,
      normalized: {
        lengthInput: lengthParsed.normalizedInput,
        widthInput: widthParsed.normalizedInput,
        nag: rawNag,
        isDeduction: Boolean(rowInput.isDeduction),
        lengthDecimal:
          calculationMode === 'notebook_truncate'
            ? lengthParsed.decimalFeetTrunc2
            : lengthParsed.decimalFeetExact,
        widthDecimal:
          calculationMode === 'notebook_truncate'
            ? widthParsed.decimalFeetTrunc2
            : widthParsed.decimalFeetExact,
      },
      computedQuantity,
      computedAmount,
    };
  }

  if (calculationType === 'quantity_rate') {
    const qty = Number(rowInput.nag);
    if (!Number.isFinite(qty) || qty < 0) {
      return { valid: false, error: 'Quantity / Nag must be a non-negative number' };
    }
    const computedQuantity = sign * Math.round((qty + Number.EPSILON) * 100) / 100;
    const computedAmount = roundCurrency(computedQuantity * safeRate, amountRounding);
    return {
      valid: true,
      normalized: {
        lengthInput: '',
        widthInput: '',
        nag: qty,
        isDeduction: Boolean(rowInput.isDeduction),
      },
      computedQuantity,
      computedAmount,
    };
  }

  if (calculationType === 'manual_measurement') {
    const val = Number(rowInput.manualValue);
    if (!Number.isFinite(val) || val < 0) {
      return { valid: false, error: 'Manual measurement must be a non-negative number' };
    }
    const computedQuantity = sign * roundMeasurement(val, calculationMode);
    const computedAmount = roundCurrency(computedQuantity * safeRate, amountRounding);
    return {
      valid: true,
      normalized: {
        lengthInput: '',
        widthInput: '',
        nag: 1,
        manualValue: val,
        isDeduction: Boolean(rowInput.isDeduction),
      },
      computedQuantity,
      computedAmount,
    };
  }

  // manual_amount
  const amt = Number(rowInput.manualAmount);
  if (!Number.isFinite(amt) || amt < 0) {
    return { valid: false, error: 'Manual amount must be a non-negative number' };
  }
  const computedAmount = sign * roundCurrency(amt, amountRounding);
  return {
    valid: true,
    normalized: {
      lengthInput: '',
      widthInput: '',
      nag: 1,
      manualAmount: amt,
      isDeduction: Boolean(rowInput.isDeduction),
    },
    computedQuantity: 0,
    computedAmount,
  };
}

/**
 * Recompute all rows, categoryTotal, and amountTotal on a measurement group object.
 */
export function recalculateMeasurementGroup(group, options = {}) {
  const calcType = group.calculationTypeSnapshot;
  const rate = Number(group.rateSnapshot) || 0;
  const amountRounding = options.amountRounding || 'nearest';

  let totalQty = 0;
  let totalManualAmt = 0;

  const updatedRows = (group.rows || []).map((row) => {
    // Allow rows within a feet-inches group to optionally store a manual override value
    // (like "Chappas 19.66" or "Polish 77.47" in the handwritten register)
    if (
      (calcType === 'feet_inches_nag' || calcType === 'length_width') &&
      row.manualValue !== undefined &&
      row.manualValue !== null &&
      row.manualValue !== '' &&
      (!row.lengthInput || String(row.lengthInput).trim() === '')
    ) {
      const sign = row.isDeduction ? -1 : 1;
      const qty = sign * roundMeasurement(Number(row.manualValue) || 0, options.calculationMode);
      const amt = roundCurrency(qty * rate, amountRounding);
      totalQty += qty;
      return {
        ...row,
        computedQuantity: qty,
        computedAmount: amt,
      };
    }

    const res = computeMeasurementRow(row, calcType, rate, options);
    if (!res.valid) {
      throw new Error(res.error);
    }
    totalQty += res.computedQuantity;
    totalManualAmt += res.computedAmount;
    return {
      ...row,
      ...res.normalized,
      computedQuantity: res.computedQuantity,
      computedAmount: res.computedAmount,
    };
  });

  const categoryTotal = Math.round((totalQty + Number.EPSILON) * 100) / 100;
  const amountTotal =
    calcType === 'manual_amount'
      ? roundCurrency(totalManualAmt, amountRounding)
      : roundCurrency(categoryTotal * rate, amountRounding);

  return {
    rows: updatedRows,
    categoryTotal,
    amountTotal,
  };
}

/**
 * Compute a project-level extra charge (e.g. Mistri+Kuli, 10% lifting charge, Marble repolishing).
 */
export function computeExtraCharge(charge, categoryTotalsById = {}, allCategoriesSubtotal = 0, amountRounding = 'nearest') {
  const sign = charge.isDeduction ? -1 : 1;

  if (charge.chargeType === 'quantity_rate') {
    const qty = Number(charge.quantity) || 0;
    const rate = Number(charge.rate) || 0;
    return sign * roundCurrency(qty * rate, amountRounding);
  }

  if (charge.chargeType === 'percentage') {
    const pct = Number(charge.percentage) || 0;
    let base = 0;
    if (charge.baseType === 'manual_base') {
      base = Number(charge.manualBaseAmount) || 0;
    } else if (charge.baseType === 'selected_categories') {
      const ids = Array.isArray(charge.baseCategoryIds) ? charge.baseCategoryIds.map(String) : [];
      base = ids.reduce((sum, id) => sum + (Number(categoryTotalsById[id]) || 0), 0);
    } else {
      base = Number(allCategoriesSubtotal) || 0;
    }
    return sign * roundCurrency((base * pct) / 100, amountRounding);
  }

  // fixed / lump-sum
  const amt = Number(charge.fixedAmount ?? charge.amount) || 0;
  return sign * roundCurrency(amt, amountRounding);
}
