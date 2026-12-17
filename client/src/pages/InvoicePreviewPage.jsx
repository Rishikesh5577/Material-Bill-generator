import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Printer, FileDown, Plus } from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatQty, formatDate } from '../utils/formatters.js';

function formatRowExpr(group, row) {
  const calcType = group.calculationTypeSnapshot;
  let expr = '';
  if (calcType === 'feet_inches_nag') {
    expr = row.lengthInput
      ? `${row.lengthInput}${
          row.widthInput && row.widthInput !== '1' ? ` × ${row.widthInput}` : ''
        } × ${row.nag} no`
      : `${row.manualValue}`;
  } else if (calcType === 'length_width') {
    expr = row.lengthInput
      ? `${row.lengthInput} × ${row.widthInput}${
          Number(row.nag) !== 1 ? ` × ${row.nag} no` : ''
        }`
      : `${row.manualValue}`;
  } else if (calcType === 'quantity_rate') {
    expr = `${row.nag} no`;
  } else if (calcType === 'manual_measurement') {
    expr = `${row.manualValue}`;
  } else {
    expr = formatINR(row.manualAmount);
  }

  const resultStr =
    calcType === 'manual_amount'
      ? formatINR(row.computedAmount)
      : `${formatQty(row.computedQuantity)} ${group.unitLabelSnapshot || 'ft'}`;

  return {
    text: `${expr} = ${resultStr}`,
    isDeduction: Boolean(row.isDeduction),
  };
}

function GroupBreakdownTable({ groups }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-100">
          <tr>
            <th className="py-1.5 px-2 text-left w-32">Category</th>
            <th className="py-1.5 px-2 text-left">Measurements</th>
            <th className="py-1.5 px-2 text-right">Qty × Rate</th>
            <th className="py-1.5 px-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {groups.map((g) => (
            <tr key={g._id}>
              <td className="py-2 px-2 font-bold text-slate-800 align-top">
                {g.categoryNameSnapshot}
              </td>
              <td className="py-2 px-2 font-mono space-y-0.5">
                {g.rows.map((r, rIdx) => {
                  const formatted = formatRowExpr(g, r);
                  return (
                    <div
                      key={r._id || rIdx}
                      className={formatted.isDeduction ? 'text-red-600 font-semibold' : 'text-slate-600'}
                    >
                      {formatted.text}
                    </div>
                  );
                })}
              </td>
              <td className="py-2 px-2 text-right text-slate-600 align-top whitespace-nowrap">
                {g.calculationTypeSnapshot === 'manual_amount'
                  ? '-'
                  : `${formatQty(g.categoryTotal)} ${g.unitLabelSnapshot} × ${formatINR(g.rateSnapshot)}`}
              </td>
              <td className="py-2 px-2 text-right font-bold text-slate-900 align-top whitespace-nowrap">
                {formatINR(g.amountTotal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function InvoicePreviewPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const autoPrintedRef = useRef(false);

  const autoPrint = searchParams.get('autoprint') === '1';
  const nextIsNew = searchParams.get('next') === 'new';

  useEffect(() => {
    autoPrintedRef.current = false;
    setLoading(true);
    apiRequest(`/invoices/${id}`)
      .then(setInvoice)
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!autoPrint || loading || !invoice) return undefined;

    const handleAfterPrint = () => {
      if (nextIsNew) {
        navigate(
          `/terminal/new?saved=${encodeURIComponent(invoice.invoiceNumber)}&savedId=${invoice._id}`,
          { replace: true }
        );
      }
    };

    window.addEventListener('afterprint', handleAfterPrint);

    let timer = null;
    if (!autoPrintedRef.current) {
      timer = setTimeout(() => {
        autoPrintedRef.current = true;
        window.print();
      }, 250);
    }

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [autoPrint, nextIsNew, loading, invoice, navigate]);

  if (loading) return <div className="p-10 text-center text-sm text-slate-500">Loading invoice...</div>;
  if (!invoice) return <div className="p-10 text-center text-sm text-rose-600">Invoice not found.</div>;

  const biz = invoice.businessSnapshot || {};
  const cust = invoice.customerSnapshot || {};
  const proj = invoice.projectSnapshot || {};
  const isProjectHierarchy = proj.hierarchyMode === 'project';

  const nonEmptyRooms = (invoice.roomsSnapshot || [])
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

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {nextIsNew && (
            <Link
              to={`/terminal/new?saved=${encodeURIComponent(invoice.invoiceNumber)}&savedId=${invoice._id}`}
              data-sound="add"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 shadow-xs"
            >
              <Plus className="h-4 w-4" /> New Bill (Empty Cart)
            </Link>
          )}
          <Link
            to={`/projects/${invoice.projectId}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Back to {proj.projectNumber || 'Bill'}
          </Link>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
          <button
            type="button"
            onClick={() => openPdfUrl(`/invoices/${invoice._id}/pdf`)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            <FileDown className="h-4 w-4" /> Download PDF
          </button>
        </div>
      </div>

      <div className="print-sheet mx-auto max-w-4xl rounded-2xl bg-white border border-slate-200 p-4 sm:p-8 shadow-sm space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{biz.businessName}</h1>
            {biz.tagline && <p className="text-xs text-slate-500">{biz.tagline}</p>}
            <p className="text-xs text-slate-600 mt-1">
              {[biz.address, biz.phone ? `Mob: ${biz.phone}` : '', biz.gstNumber ? `GSTIN: ${biz.gstNumber}` : '']
                .filter(Boolean)
                .join(' • ')}
            </p>
          </div>
          <div className="sm:text-right">
            <div className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
              {invoice.documentType}
            </div>
            <div className="font-mono text-base font-bold text-slate-900">{invoice.invoiceNumber}</div>
            <div className="text-xs text-slate-500">Date: {formatDate(invoice.billDate)}</div>
          </div>
        </div>

        {/* Customer & Project Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-b border-slate-200 pb-4">
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-400">Bill To (Customer)</div>
            <div className="font-bold text-slate-900 text-base">{cust.name}</div>
            {cust.mobile && <div className="text-xs text-slate-600">Mobile: {cust.mobile}</div>}
            {cust.address && <div className="text-xs text-slate-600">{cust.address}</div>}
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-400">Project / Work Details</div>
            <div className="font-bold text-slate-900 text-base">{proj.projectName}</div>
            <div className="text-xs text-slate-600">
              Scope:{' '}
              {invoice.scopeType === 'project'
                ? 'Full Consolidated Project'
                : invoice.scopeType === 'room'
                ? `${isProjectHierarchy ? 'FLOOR / AREA' : 'FLAT / ROOM'} — ${invoice.scopeName}`
                : invoice.scopeType === 'flat'
                ? `FLAT / ROOM — ${invoice.scopeName}`
                : `WINDOW / WALL — ${invoice.scopeName}`}
            </div>
            {proj.siteAddress && <div className="text-xs text-slate-600">Site: {proj.siteAddress}</div>}
          </div>
        </div>

        {/* Sum-up Table */}
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 mb-2">
            Bill Summary (* Sum-up *)
          </h2>
          <div className="overflow-x-auto border-y border-slate-300">
            <table className="w-full text-sm">
              <thead className="border-b-2 border-slate-800 text-xs uppercase text-slate-700">
                <tr>
                  <th className="py-2 px-3 text-left w-14 whitespace-nowrap">Sr No</th>
                  <th className="py-2 px-3 text-left">Work / Category</th>
                  <th className="py-2 px-3 text-right">Total Qty</th>
                  <th className="py-2 px-3 text-right">Rate</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(invoice.categorySummarySnapshot || []).map((cat, idx) => (
                  <tr key={cat.categoryName}>
                    <td className="py-2 px-3 text-xs text-slate-400">{idx + 1}</td>
                    <td className="py-2 px-3 font-semibold text-slate-800">{cat.categoryName}</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-700">
                      {formatQty(cat.totalQuantity)} {cat.unitLabel}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-600">
                      {cat.calculationType === 'manual_amount' ? '-' : formatINR(cat.rate)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900">
                      {formatINR(cat.totalAmount)}
                    </td>
                  </tr>
                ))}
                {(invoice.extraChargesSnapshot || []).map((ch, idx) => (
                  <tr key={`${ch.title}-${idx}`}>
                    <td className="py-2 px-3 text-xs text-slate-400">
                      {(invoice.categorySummarySnapshot || []).length + idx + 1}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-800">{ch.title}</td>
                    <td className="py-2 px-3 text-right font-mono text-xs text-slate-600">
                      {ch.chargeType === 'quantity_rate'
                        ? `${formatQty(ch.quantity)} no`
                        : ch.chargeType === 'percentage'
                        ? `${ch.percentage}%`
                        : 'Fixed'}
                    </td>
                    <td className="py-2 px-3 text-right text-xs text-slate-600">
                      {ch.chargeType === 'quantity_rate' ? formatINR(ch.rate) : '-'}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900">
                      {formatINR(ch.computedAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-full sm:w-72 space-y-1.5 text-sm">
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between text-rose-700">
                <span>Discount (-)</span>
                <span>-{formatINR(invoice.discountAmount)}</span>
              </div>
            )}
            {invoice.taxAmount > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Tax / GST (+)</span>
                <span>+{formatINR(invoice.taxAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-slate-900 border-t border-slate-400 pt-2">
              <span>Total Amount</span>
              <span>{formatINR(invoice.netPayable)}</span>
            </div>
            {invoice.scopeType === 'project' && (
              <>
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Payments Received (-)</span>
                  <span>-{formatINR(invoice.totalPaidSnapshot)}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-red-700 border-y-2 border-slate-900 py-1.5">
                  <span>Remaining Balance</span>
                  <span>{formatINR(invoice.balanceSnapshot)} /-</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Floor / Flat / Window Detailed Measurement Breakdown */}
        {nonEmptyRooms.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-5">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
              {isProjectHierarchy
                ? 'Detailed Measurement Sheet (Floor & Flat/Room & Window/Wall Wise)'
                : 'Detailed Measurement Sheet (Flat/Room & Window/Wall Wise)'}
            </h2>

            {nonEmptyRooms.map((room) => (
              <div key={room._id} className="space-y-3">
                <div className="border-b-2 border-slate-800 pb-1 flex items-center justify-between text-sm font-bold text-slate-900">
                  <span>{room.name}</span>
                  <span>
                    {isProjectHierarchy ? 'Floor / Area Total' : 'Flat / Room Total'}:{' '}
                    {formatINR(room.roomTotal)}
                  </span>
                </div>

                <div className="space-y-3">
                  {room.units.map((unit) => (
                    <div key={unit._id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-blue-900 border-b border-slate-200 pb-1">
                        <span>{unit.name}</span>
                        <span>
                          {isProjectHierarchy ? 'Flat / Room Total' : 'Window / Wall Total'}:{' '}
                          {formatINR(unit.unitTotal)}
                        </span>
                      </div>

                      {unit.groups.length > 0 && <GroupBreakdownTable groups={unit.groups} />}

                      {(unit.windows || []).map((win) => (
                        <div key={win._id} className="pl-3 border-l-2 border-emerald-200 space-y-1.5 mt-2">
                          <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                            <span>{win.name}</span>
                            <span>Window / Wall Total: {formatINR(win.unitTotal)}</span>
                          </div>
                          <GroupBreakdownTable groups={win.groups} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-8 flex justify-between text-xs text-slate-500 border-t border-slate-100">
          <span>Customer Signature</span>
          <span>Authorized Signatory ({biz.businessName})</span>
        </div>
      </div>
    </div>
  );
}
