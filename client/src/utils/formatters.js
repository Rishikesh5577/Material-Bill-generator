/**
 * Client-side formatting and live measurement preview helpers.
 * Note: Authoritative totals always come from the Express backend.
 */

export function formatINR(value, symbol = '₹') {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(abs);
  return num < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function formatQty(value) {
  const num = Number(value) || 0;
  if (Number.isInteger(num)) return String(num);
  return num.toFixed(2).replace(/\.?0+$/, '');
}

export function formatDate(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function previewFeetInches(rawInput, calculationMode = 'exact_inches') {
  if (rawInput === undefined || rawInput === null || String(rawInput).trim() === '') {
    return null;
  }
  let text = String(rawInput).trim().replace(/["”]/g, '').replace(/['’]\s*/g, '.').replace(/\s+/g, '.');
  if (text.startsWith('-')) {
    return { valid: false, label: 'Use Deduction (-)' };
  }
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) {
    return { valid: false, label: 'Use 2.9 or 4.10' };
  }
  const feet = Number.parseInt(match[1], 10);
  const inches = match[2] !== undefined ? Number.parseInt(match[2], 10) : 0;
  if (inches < 0 || inches > 11) {
    return { valid: false, label: `Inches 0–11 only (.${match[2]})` };
  }
  const totalInches = feet * 12 + inches;
  const decimal =
    calculationMode === 'notebook_truncate'
      ? Math.floor((totalInches * 100) / 12) / 100
      : Math.round(((totalInches / 12) + Number.EPSILON) * 100) / 100;

  return {
    valid: true,
    feet,
    inches,
    totalInches,
    decimal,
    label: `${feet}' ${inches}" = ${decimal.toFixed(2)} ft`,
  };
}

export function previewRowQuantity(
  { lengthInput, widthInput, nag, manualValue, isDeduction },
  calculationType,
  calculationMode = 'exact_inches'
) {
  const sign = isDeduction ? -1 : 1;
  if (calculationType === 'feet_inches_nag' || calculationType === 'length_width') {
    if (manualValue !== '' && manualValue !== null && manualValue !== undefined && !lengthInput) {
      return sign * (Number(manualValue) || 0);
    }
    const len = previewFeetInches(lengthInput, calculationMode);
    if (!len || !len.valid) return null;
    const wid =
      calculationType === 'feet_inches_nag' && (!widthInput || String(widthInput).trim() === '')
        ? { valid: true, totalInches: 12 }
        : previewFeetInches(widthInput, calculationMode);
    if (!wid || !wid.valid) return null;
    const n = nag === '' || nag === undefined ? 1 : Number(nag);
    if (!Number.isFinite(n) || n < 0) return null;

    if (calculationMode === 'notebook_truncate') {
      const lenH = Math.floor((len.totalInches * 100) / 12);
      const widH = Math.floor((wid.totalInches * 100) / 12);
      const nagS = Math.round(n * 1000);
      return sign * (Math.floor(((lenH * widH * nagS) / 10000000) * 100 + 1e-9) / 100);
    }
    return sign * (Math.round((((len.totalInches * wid.totalInches) / 144) * n + Number.EPSILON) * 100) / 100);
  }
  if (calculationType === 'quantity_rate') {
    const n = Number(nag);
    return Number.isFinite(n) ? sign * n : null;
  }
  if (calculationType === 'manual_measurement') {
    const v = Number(manualValue);
    return Number.isFinite(v) ? sign * v : null;
  }
  return null;
}

export const CALC_TYPE_LABELS = {
  feet_inches_nag: {
    en: 'Feet-Inches × Nag',
    example: '2.9 × 3 = 8.25',
  },
  length_width: {
    en: 'Length × Width (Tiles/Area)',
    example: '13.9 × 2.8 = 36.57',
  },
  quantity_rate: {
    en: 'Count / Quantity × Rate',
    example: '10 no × ₹40 = ₹400',
  },
  manual_measurement: {
    en: 'Direct Measurement Value',
    example: '19.66 × ₹60',
  },
  manual_amount: {
    en: 'Manual Lump-sum Amount',
    example: '₹70,000',
  },
};

export const PROJECT_STATUS_STYLES = {
  Draft: { text: 'text-slate-600', dot: 'bg-slate-400' },
  'In Progress': { text: 'text-amber-700', dot: 'bg-amber-500' },
  Completed: { text: 'text-blue-700', dot: 'bg-blue-600' },
  Billed: { text: 'text-emerald-700', dot: 'bg-emerald-500' },
};
