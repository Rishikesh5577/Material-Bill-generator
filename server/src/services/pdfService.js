import PDFDocument from 'pdfkit';

/**
 * Format a number in Indian numbering style (e.g. 2,35,490) safe for PDF standard fonts.
 */
export function formatPdfAmount(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(abs);
  return num < 0 ? `-Rs. ${formatted}` : `Rs. ${formatted}`;
}

export function formatPdfQty(value) {
  const num = Number(value) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '');
}

function formatDate(dateVal) {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function drawRule(doc, y, color = '#CBD5E1', width = 0.75) {
  doc
    .save()
    .strokeColor(color)
    .lineWidth(width)
    .moveTo(40, y)
    .lineTo(doc.page.width - 40, y)
    .stroke()
    .restore();
}

function ensureSpace(doc, requiredHeight = 60, onNewPage = null) {
  if (doc.y + requiredHeight > doc.page.height - 52) {
    doc.addPage();
    doc.x = 40;
    doc.y = 40;
    if (onNewPage) onNewPage();
    return true;
  }
  return false;
}

function formatRowExpr(group, row) {
  const calcType = group.calculationTypeSnapshot;
  let expr = '';
  if (calcType === 'feet_inches_nag') {
    expr = row.lengthInput
      ? `${row.lengthInput}${
          row.widthInput && row.widthInput !== '1' ? ` x ${row.widthInput}` : ''
        } x ${row.nag} no`
      : `${row.manualValue}`;
  } else if (calcType === 'length_width') {
    expr = row.lengthInput
      ? `${row.lengthInput} x ${row.widthInput}${
          Number(row.nag) !== 1 ? ` x ${row.nag} no` : ''
        }`
      : `${row.manualValue}`;
  } else if (calcType === 'quantity_rate') {
    expr = `${row.nag} no`;
  } else if (calcType === 'manual_measurement') {
    expr = `${row.manualValue}`;
  } else {
    expr = formatPdfAmount(row.manualAmount);
  }

  const resultStr =
    calcType === 'manual_amount'
      ? formatPdfAmount(row.computedAmount)
      : `${formatPdfQty(row.computedQuantity)} ${group.unitLabelSnapshot || 'ft'}`;

  const isDirectManual = !row.lengthInput && row.manualValue !== null && row.manualValue !== undefined;
  const deductSuffix = row.isDeduction ? ' (Deduct)' : '';
  return {
    text: isDirectManual ? `${resultStr}${deductSuffix}` : `${expr} = ${resultStr}${deductSuffix}`,
    isDeduction: Boolean(row.isDeduction),
  };
}

/**
 * Streams a clean, structured, customer-friendly Measurement & Billing PDF.
 */
export function streamBillingPdf(res, data, filename = 'bill.pdf') {
  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  doc.pipe(res);

  const left = 40;
  const pageWidth = doc.page.width - 80; // 515.28pt on A4
  const biz = data.business || {};
  const customer = data.customer || {};
  const project = data.project || {};

  // === PAGE 1: EXECUTIVE SUMMARY BILL ===
  // Top Header
  doc
    .font('Helvetica-Bold')
    .fontSize(18)
    .fillColor('#0F172A')
    .text(biz.businessName || 'Measurement & Billing', left, 40, { width: 320 });

  let leftHeaderY = doc.y;
  if (biz.tagline) {
    doc.font('Helvetica').fontSize(9).fillColor('#64748B').text(biz.tagline, left, leftHeaderY, { width: 320 });
    leftHeaderY = doc.y;
  }
  const bizMeta = [
    biz.address,
    biz.phone ? `Mob: ${biz.phone}` : '',
    biz.gstNumber ? `GSTIN: ${biz.gstNumber}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (bizMeta) {
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text(bizMeta, left, leftHeaderY + 1, { width: 320 });
    leftHeaderY = doc.y;
  }

  // Right Document Header (plain print layout, no card box)
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor('#0F172A')
    .text(data.title || 'BILL / INVOICE', 360, 40, { width: pageWidth - 320, align: 'right' });
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#334155')
    .text(`Bill No: ${data.documentNumber || project.projectNumber || '-'}`, 360, 56, {
      width: pageWidth - 320,
      align: 'right',
    });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#475569')
    .text(`Date: ${formatDate(data.billDate || project.billDate)}`, 360, 70, {
      width: pageWidth - 320,
      align: 'right',
    });

  const dividerY = Math.max(leftHeaderY + 10, 96);
  drawRule(doc, dividerY, '#0F172A', 1.25);

  // Customer & Project Details (flat two-column print layout)
  const boxY = dividerY + 10;

  doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748B').text('BILL TO (CUSTOMER)', left, boxY);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A').text(customer.name || '-', left, boxY + 12, { width: 245 });
  const custLine = [customer.mobile ? `Mob: ${customer.mobile}` : '', customer.address].filter(Boolean).join('  |  ');
  if (custLine) {
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(custLine, left, boxY + 28, { width: 245 });
  }

  const rightColX = left + 270;
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748B').text('PROJECT / WORK DETAILS', rightColX, boxY);
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor('#0F172A')
    .text(project.projectName || '-', rightColX, boxY + 12, { width: 245 });
  const projMeta = [
    data.scopeLabel ? `Scope: ${data.scopeLabel}` : '',
    project.siteAddress ? `Site: ${project.siteAddress}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (projMeta) {
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(projMeta, rightColX, boxY + 28, { width: 245 });
  }

  const detailsBottomY = boxY + 52;
  drawRule(doc, detailsBottomY, '#CBD5E1', 0.75);
  doc.x = left;
  doc.y = detailsBottomY + 12;

  // Section 1: Category Summary (* Sum-up *)
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0F172A').text('BILL SUMMARY (* SUM-UP *)', left, doc.y);
  doc.moveDown(0.35);

  const col = {
    idx: left,
    item: left + 36,
    qty: left + 245,
    unit: left + 318,
    rate: left + 372,
    amt: left + 440,
  };

  const renderSumHeader = () => {
    const y = doc.y;
    drawRule(doc, y, '#334155', 0.9);
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0F172A');
    doc.text('Sr No', col.idx + 2, y + 6, { width: 32 });
    doc.text('Work / Category', col.item, y + 6, { width: 205 });
    doc.text('Total Qty', col.qty, y + 6, { width: 65, align: 'right' });
    doc.text('Unit', col.unit + 6, y + 6, { width: 45 });
    doc.text('Rate', col.rate, y + 6, { width: 62, align: 'right' });
    doc.text('Amount', col.amt, y + 6, { width: 70, align: 'right' });
    drawRule(doc, y + 21, '#334155', 0.9);
    doc.x = left;
    doc.y = y + 22;
  };

  renderSumHeader();

  let rowNum = 0;
  for (const cat of data.categorySummary || []) {
    ensureSpace(doc, 22, renderSumHeader);
    rowNum += 1;
    const y = doc.y;
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text(String(rowNum), col.idx + 2, y + 6, { width: 32 });
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0F172A').text(cat.categoryName, col.item, y + 5, { width: 205 });
    doc.font('Helvetica').fontSize(9).fillColor('#334155').text(formatPdfQty(cat.totalQuantity), col.qty, y + 5, { width: 65, align: 'right' });
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text(cat.unitLabel || 'ft', col.unit + 6, y + 6, { width: 45 });
    doc.font('Helvetica').fontSize(9).fillColor('#334155').text(
      cat.calculationType === 'manual_amount' ? '-' : formatPdfAmount(cat.rate),
      col.rate,
      y + 5,
      { width: 62, align: 'right' }
    );
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0F172A').text(formatPdfAmount(cat.totalAmount), col.amt, y + 5, {
      width: 70,
      align: 'right',
    });
    drawRule(doc, y + 20, '#E2E8F0', 0.5);
    doc.x = left;
    doc.y = y + 20;
  }

  for (const ch of data.extraCharges || []) {
    ensureSpace(doc, 22, renderSumHeader);
    rowNum += 1;
    const y = doc.y;
    let qtyLabel = 'Fixed';
    let rateLabel = '-';
    if (ch.chargeType === 'quantity_rate') {
      qtyLabel = `${formatPdfQty(ch.quantity)} no`;
      rateLabel = formatPdfAmount(ch.rate);
    } else if (ch.chargeType === 'percentage') {
      qtyLabel = `${ch.percentage}%`;
    }
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text(String(rowNum), col.idx + 2, y + 6, { width: 32 });
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0F172A').text(ch.title, col.item, y + 5, { width: 205 });
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(qtyLabel, col.qty, y + 6, { width: 65, align: 'right' });
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text('-', col.unit + 6, y + 6, { width: 45 });
    doc.font('Helvetica').fontSize(9).fillColor('#475569').text(rateLabel, col.rate, y + 5, { width: 62, align: 'right' });
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0F172A').text(formatPdfAmount(ch.computedAmount), col.amt, y + 5, {
      width: 70,
      align: 'right',
    });
    drawRule(doc, y + 20, '#E2E8F0', 0.5);
    doc.x = left;
    doc.y = y + 20;
  }

  // Right-aligned flat Summary Totals lines
  doc.y += 10;
  const totals = data.totals || {};
  const showPayments = data.includePayments !== false && totals.totalPaid > 0;
  const summaryLines = [];
  if (totals.discountAmount > 0 || totals.taxAmount > 0) {
    summaryLines.push({ label: 'Gross Subtotal', val: totals.grossTotal, color: '#334155' });
  }
  if (totals.discountAmount > 0) {
    summaryLines.push({ label: 'Discount (-)', val: -totals.discountAmount, color: '#B91C1C' });
  }
  if (totals.taxAmount > 0) {
    summaryLines.push({ label: 'Tax / GST (+)', val: totals.taxAmount, color: '#334155' });
  }
  summaryLines.push({ label: 'Total Amount', val: totals.netPayable, bold: true, color: '#0F172A', ruleAbove: true });
  if (showPayments) {
    summaryLines.push({ label: 'Payments Received (-)', val: -totals.totalPaid, color: '#047857' });
    summaryLines.push({ label: 'Remaining Balance', val: totals.remainingBalance, bold: true, color: '#B91C1C', ruleAbove: true, ruleBelow: true });
  }

  const cardHeight = summaryLines.length * 20 + 8;
  ensureSpace(doc, cardHeight + 65);
  const cardX = left + pageWidth - 235;
  const cardW = 235;
  let lineY = doc.y;

  for (const item of summaryLines) {
    if (item.ruleAbove) {
      doc.save().strokeColor('#94A3B8').lineWidth(0.75).moveTo(cardX, lineY).lineTo(cardX + cardW, lineY).stroke().restore();
      lineY += 4;
    }
    doc
      .font(item.bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(item.bold ? 10 : 9)
      .fillColor(item.color)
      .text(item.label, cardX, lineY + 1, { width: 135 });
    doc
      .font(item.bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(item.bold ? 10.5 : 9)
      .fillColor(item.color)
      .text(formatPdfAmount(item.val), cardX + 135, lineY + 1, { width: 100, align: 'right' });
    lineY += 19;
    if (item.ruleBelow) {
      doc.save().strokeColor('#0F172A').lineWidth(1).moveTo(cardX, lineY).lineTo(cardX + cardW, lineY).stroke().restore();
      lineY += 4;
    }
  }

  doc.x = left;
  doc.y = lineY + 14;

  // Notes & Signatures on Summary Page
  if (data.notes || biz.termsAndNotes) {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#334155').text('Notes:', left, doc.y);
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text(data.notes || biz.termsAndNotes, left, doc.y + 2, {
      width: pageWidth,
    });
    doc.y += 12;
  }

  const sigY = Math.max(doc.y + 22, doc.page.height - 95);
  if (sigY < doc.page.height - 60) {
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text('Customer Signature', left + 20, sigY);
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#475569')
      .text(`Authorized Signatory (${biz.businessName || 'MeasureBill'})`, left + pageWidth - 280, sigY, {
        width: 260,
        align: 'right',
      });
  }

  // === PAGES 2+: DETAILED FLOOR, FLAT/ROOM & WINDOW MEASUREMENT SHEET ===
  const nonEmptyRooms = (data.rooms || [])
    .map((room) => ({
      ...room,
      units: (room.units || [])
        .map((unit) => ({
          ...unit,
          groups: (unit.groups || []).filter((g) => (g.rows || []).length > 0),
          windows: (unit.windows || [])
            .map((win) => ({
              ...win,
              groups: (win.groups || []).filter((g) => (g.rows || []).length > 0),
            }))
            .filter((win) => win.groups.length > 0),
        }))
        .filter((unit) => unit.groups.length > 0 || unit.windows.length > 0),
    }))
    .filter((room) => room.units.length > 0);

  const isProjectHierarchy = project.hierarchyMode === 'project';
  if (nonEmptyRooms.length > 0) {
    doc.addPage();
    doc.x = left;
    doc.y = 40;

    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor('#0F172A')
      .text(
        isProjectHierarchy
          ? 'DETAILED MEASUREMENT SHEET (FLOOR, FLAT/ROOM & WINDOW/WALL WISE)'
          : 'DETAILED MEASUREMENT SHEET (FLAT/ROOM & WINDOW/WALL WISE)',
        left,
        doc.y
      );
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#64748B')
      .text(`${customer.name || ''}  •  ${project.projectName || ''}  •  ${data.documentNumber || ''}`, left, doc.y + 2);
    doc.y += 10;
    drawRule(doc, doc.y, '#0F172A', 1);
    doc.y += 10;

    const mCol = {
      cat: left,
      meas: left + 115,
      qty: left + 355,
      amt: left + 445,
    };

    const renderGroupList = (groupList) => {
      const thY = doc.y;
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#64748B');
      doc.text('CATEGORY', mCol.cat + 6, thY + 3, { width: 105 });
      doc.text('MEASUREMENTS', mCol.meas, thY + 3, { width: 235 });
      doc.text('TOTAL QTY × RATE', mCol.qty, thY + 3, { width: 85, align: 'right' });
      doc.text('AMOUNT', mCol.amt, thY + 3, { width: 65, align: 'right' });
      drawRule(doc, thY + 14, '#CBD5E1', 0.6);
      doc.x = left;
      doc.y = thY + 16;

      for (const group of groupList) {
        const exprItems = group.rows.map((r) => formatRowExpr(group, r));
        const lineCount = exprItems.length;
        const rowHeight = Math.max(20, lineCount * 11 + 8);

        ensureSpace(doc, rowHeight + 6);
        const gy = doc.y;

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#0F172A')
          .text(group.categoryNameSnapshot, mCol.cat + 6, gy + 4, { width: 105 });

        let my = gy + 4;
        for (const item of exprItems) {
          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor(item.isDeduction ? '#DC2626' : '#334155')
            .text(item.text, mCol.meas, my, { width: 235 });
          my += 11;
        }

        const qtyRateStr =
          group.calculationTypeSnapshot === 'manual_amount'
            ? '-'
            : `${formatPdfQty(group.categoryTotal)} ${group.unitLabelSnapshot || 'ft'} × ${formatPdfAmount(group.rateSnapshot)}`;

        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor('#475569')
          .text(qtyRateStr, mCol.qty, gy + 4, { width: 85, align: 'right' });

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#0F172A')
          .text(formatPdfAmount(group.amountTotal), mCol.amt, gy + 4, { width: 65, align: 'right' });

        drawRule(doc, gy + rowHeight, '#E2E8F0', 0.5);
        doc.x = left;
        doc.y = gy + rowHeight;
      }
      doc.y += 8;
    };

    for (const room of nonEmptyRooms) {
      ensureSpace(doc, 70);
      const roomY = doc.y;
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0F172A').text(room.name, left, roomY + 2, { width: 350 });
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor('#0F172A')
        .text(
          `${isProjectHierarchy ? 'Floor Total' : 'Flat / Room Total'}: ${formatPdfAmount(room.roomTotal)}`,
          left + 350,
          roomY + 2,
          {
            width: pageWidth - 350,
            align: 'right',
          }
        );
      drawRule(doc, roomY + 17, '#334155', 0.9);
      doc.x = left;
      doc.y = roomY + 22;

      for (const unit of room.units) {
        ensureSpace(doc, 55);
        const unitY = doc.y;
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1E3A8A').text(unit.name, left + 4, unitY + 2, { width: 350 });
        doc
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .fillColor('#1E3A8A')
          .text(
            `${isProjectHierarchy ? 'Flat / Room Total' : 'Window / Wall Total'}: ${formatPdfAmount(unit.unitTotal)}`,
            left + 350,
            unitY + 2,
            {
              width: pageWidth - 354,
              align: 'right',
            }
          );
        doc.x = left;
        doc.y = unitY + 16;

        if (unit.groups.length > 0) {
          renderGroupList(unit.groups);
        }

        for (const win of unit.windows || []) {
          ensureSpace(doc, 50);
          const winY = doc.y;
          doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0F766E').text(`• ${win.name}`, left + 10, winY + 1, { width: 340 });
          doc
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .fillColor('#0F766E')
            .text(`Window / Wall Total: ${formatPdfAmount(win.unitTotal)}`, left + 350, winY + 1, {
              width: pageWidth - 354,
              align: 'right',
            });
          doc.x = left;
          doc.y = winY + 14;
          renderGroupList(win.groups);
        }
      }
      doc.y += 6;
    }
  }

  // Page numbers across all generated pages (temporarily clear bottom margin so footer never spawns blank pages)
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#94A3B8')
      .text(`Page ${i + 1} of ${range.count}`, left, doc.page.height - 28, {
        width: pageWidth,
        align: 'center',
        lineBreak: false,
      });
    doc.page.margins.bottom = savedBottom;
  }

  doc.end();
}
