import ExcelJS from 'exceljs';

function roundQty(value) {
  const num = Number(value) || 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function formatDate(dateVal) {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function colNumberToLetter(num) {
  let str = '';
  let n = num;
  while (n > 0) {
    const rem = (n - 1) % 26;
    str = String.fromCharCode(65 + rem) + str;
    n = Math.floor((n - 1) / 26);
  }
  return str;
}

function formatMeasurementInput(group, row) {
  const calcType = group.calculationTypeSnapshot;
  let expr = '';

  if (calcType === 'feet_inches_nag') {
    expr = row.lengthInput
      ? `${row.lengthInput}${
          row.widthInput && row.widthInput !== '1' ? ` x ${row.widthInput}` : ''
        } x ${row.nag} no`
      : `${row.manualValue ?? ''} (direct)`;
  } else if (calcType === 'length_width') {
    expr = row.lengthInput
      ? `${row.lengthInput} x ${row.widthInput}${
          Number(row.nag) !== 1 ? ` x ${row.nag} no` : ''
        }`
      : `${row.manualValue ?? ''} (direct)`;
  } else if (calcType === 'quantity_rate') {
    expr = `${row.nag} no`;
  } else if (calcType === 'manual_measurement') {
    expr = `${row.manualValue ?? ''}`;
  } else {
    expr = row.note || row.label || 'Lump-sum';
  }

  return row.isDeduction ? `${expr} (Deduct)` : expr;
}

function collectCategories(rooms) {
  const seen = new Map();
  const addGroups = (groups = []) => {
    for (const g of groups) {
      if (!g.rows || g.rows.length === 0) continue;
      if (g.calculationTypeSnapshot === 'manual_amount') continue;
      const name = g.categoryNameSnapshot;
      if (!seen.has(name)) {
        seen.set(name, {
          name,
          unitLabel: g.unitLabelSnapshot || 'ft',
        });
      }
    }
  };

  for (const room of rooms || []) {
    for (const unit of room.units || []) {
      addGroups(unit.groups);
      for (const win of unit.windows || []) {
        addGroups(win.groups);
      }
    }
  }
  return Array.from(seen.values());
}

/**
 * Streams an Architect Measurement Sheet Excel (.xlsx) workbook with no amounts/rates:
 * Columns: [Area / Category] | [Measurement] | [Category 1] | [Category 2] | ...
 */
export async function streamMeasurementExcel(res, data, filename = 'measurement-sheet.xlsx') {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = data.business?.businessName || 'MeasureBill';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Measurement Sheet', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const biz = data.business || {};
  const customer = data.customer || {};
  const project = data.project || {};
  const isProjectHierarchy = project.hierarchyMode === 'project';

  const nonEmptyRooms = (data.rooms || [])
    .map((room) => ({
      ...room,
      units: (room.units || [])
        .map((unit) => ({
          ...unit,
          groups: (unit.groups || []).filter(
            (g) => (g.rows || []).length > 0 && g.calculationTypeSnapshot !== 'manual_amount'
          ),
          windows: (unit.windows || [])
            .map((win) => ({
              ...win,
              groups: (win.groups || []).filter(
                (g) => (g.rows || []).length > 0 && g.calculationTypeSnapshot !== 'manual_amount'
              ),
            }))
            .filter((win) => win.groups.length > 0),
        }))
        .filter((unit) => unit.groups.length > 0 || unit.windows.length > 0),
    }))
    .filter((room) => room.units.length > 0);

  const categoryColumns = collectCategories(nonEmptyRooms);
  const totalColCount = 2 + Math.max(1, categoryColumns.length);
  const lastColLetter = colNumberToLetter(totalColCount);

  // Title & Metadata Header Rows (no amounts or rates)
  sheet.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = sheet.getCell('A1');
  titleCell.value = `${biz.businessName || 'MeasureBill'} — Measurement Sheet`;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 24;

  sheet.mergeCells(`A2:${lastColLetter}2`);
  const metaCell = sheet.getCell('A2');
  metaCell.value = [
    customer.name ? `Client: ${customer.name}` : null,
    project.projectName ? `Project: ${project.projectName}` : null,
    data.documentNumber ? `Ref: ${data.documentNumber}` : null,
    data.scopeLabel ? `Scope: ${data.scopeLabel}` : null,
    `Date: ${formatDate(data.billDate)}`,
  ]
    .filter(Boolean)
    .join('   |   ');
  metaCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(2).height = 18;

  sheet.getRow(3).height = 8;

  // Table Column Headers (Row 4)
  const headers = [
    'Area / Category',
    'Measurement',
    ...(categoryColumns.length > 0
      ? categoryColumns.map((c) => `${c.name} (${c.unitLabel})`)
      : ['Result']),
  ];
  const headerRow = sheet.getRow(4);
  headerRow.values = headers;
  headerRow.height = 24;
  headerRow.eachCell((cell, colIdx) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: colIdx <= 2 ? 'left' : 'right',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });

  const catColIndexByName = new Map();
  categoryColumns.forEach((c, idx) => {
    catColIndexByName.set(c.name, 3 + idx);
  });

  const categoryTotals = new Array(categoryColumns.length).fill(0);
  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  };

  const styleSectionRow = (row, { bgArgb, textArgb, bold = true, fontSize = 11, indent = 0 }) => {
    row.height = 20;
    for (let c = 1; c <= totalColCount; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.border = thinBorder;
      if (c === 1) {
        cell.font = { name: 'Calibri', size: fontSize, bold, color: { argb: textArgb } };
        cell.alignment = { vertical: 'middle', horizontal: 'left', indent };
      }
    }
  };

  const writeGroupRows = (groups, indent = 2) => {
    for (const group of groups) {
      const targetCol = catColIndexByName.get(group.categoryNameSnapshot);
      const catArrIdx = targetCol ? targetCol - 3 : -1;

      group.rows.forEach((r, rowIdx) => {
        const qty = roundQty(r.computedQuantity);
        if (catArrIdx >= 0) {
          categoryTotals[catArrIdx] = roundQty(categoryTotals[catArrIdx] + qty);
        }

        const row = sheet.addRow([]);
        row.height = 19;
        // Show category name on the first measurement row, blank on subsequent rows of same category
        row.getCell(1).value = rowIdx === 0 ? group.categoryNameSnapshot : '';
        row.getCell(2).value = formatMeasurementInput(group, r);

        if (targetCol) {
          row.getCell(targetCol).value = qty;
        }

        for (let c = 1; c <= totalColCount; c++) {
          const cell = row.getCell(c);
          cell.border = thinBorder;
          if (c === 1) {
            cell.font = {
              name: 'Calibri',
              size: 10.5,
              bold: rowIdx === 0,
              color: { argb: 'FF1E293B' },
            };
            cell.alignment = { vertical: 'middle', horizontal: 'left', indent };
          } else if (c === 2) {
            cell.font = {
              name: 'Calibri',
              size: 10.5,
              color: { argb: r.isDeduction ? 'FFDC2626' : 'FF334155' },
            };
            cell.alignment = { vertical: 'middle', horizontal: 'left' };
          } else {
            cell.font = {
              name: 'Calibri',
              size: 10.5,
              bold: c === targetCol,
              color: { argb: r.isDeduction ? 'FFDC2626' : 'FF0F172A' },
            };
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
            cell.numFmt = '0.##';
          }
        }
      });
    }
  };

  const dataStartRowNum = 5;

  for (const room of nonEmptyRooms) {
    // Top-level section (Floor / Area in Project mode, Flat / Room in Floor mode)
    const roomRow = sheet.addRow([room.name]);
    styleSectionRow(roomRow, {
      bgArgb: 'FFE2E8F0',
      textArgb: 'FF0F172A',
      bold: true,
      fontSize: 11.5,
      indent: 0,
    });

    for (const unit of room.units) {
      // Second level (Flat / Room in Project mode, Window / Wall in Floor mode)
      const unitRow = sheet.addRow([isProjectHierarchy ? `→ ${unit.name}` : unit.name]);
      styleSectionRow(unitRow, {
        bgArgb: 'FFF1F5F9',
        textArgb: 'FF1E3A8A',
        bold: true,
        fontSize: 10.5,
        indent: 1,
      });

      if (unit.groups.length > 0) {
        writeGroupRows(unit.groups, 2);
      }

      for (const win of unit.windows || []) {
        const winRow = sheet.addRow([win.name]);
        styleSectionRow(winRow, {
          bgArgb: 'FFF8FAFC',
          textArgb: 'FF0F766E',
          bold: true,
          fontSize: 10.5,
          indent: 2,
        });
        writeGroupRows(win.groups, 3);
      }
    }
  }

  const dataEndRowNum = sheet.rowCount;

  // Empty notice if no quantity measurements exist
  if (nonEmptyRooms.length === 0) {
    const emptyRow = sheet.addRow(['No measurements recorded yet.']);
    emptyRow.getCell(1).font = { name: 'Calibri', size: 10.5, italic: true, color: { argb: 'FF64748B' } };
  }

  // Bottom Total Row (Live SUM formula for each category column)
  const totalRow = sheet.addRow([]);
  totalRow.height = 24;
  totalRow.getCell(1).value = 'TOTAL';
  totalRow.getCell(2).value = '';

  categoryColumns.forEach((cat, idx) => {
    const colIdx = 3 + idx;
    const colLetter = colNumberToLetter(colIdx);
    const cell = totalRow.getCell(colIdx);
    if (dataEndRowNum >= dataStartRowNum) {
      cell.value = {
        formula: `SUM(${colLetter}${dataStartRowNum}:${colLetter}${dataEndRowNum})`,
        result: categoryTotals[idx],
      };
    } else {
      cell.value = 0;
    }
    cell.numFmt = '0.##';
  });

  for (let c = 1; c <= totalColCount; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    cell.alignment = { vertical: 'middle', horizontal: c <= 2 ? 'left' : 'right' };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0F172A' } },
      bottom: { style: 'double', color: { argb: 'FF0F172A' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }

  // Auto-fit column widths nicely
  sheet.getColumn(1).width = 28;
  sheet.getColumn(2).width = 24;
  for (let c = 3; c <= totalColCount; c++) {
    const headerText = String(headers[c - 1] || '');
    sheet.getColumn(c).width = Math.max(15, Math.min(28, headerText.length + 5));
  }

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}
