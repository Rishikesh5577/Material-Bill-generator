import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  FileText,
  SlidersHorizontal,
  Plus,
  Trash2,
  Printer,
  FileSpreadsheet,
  Save,
  Receipt,
  CheckCircle2,
  History,
} from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatQty, formatDate } from '../utils/formatters.js';
import Modal from './Modal.jsx';

export default function RightBillPanel({
  summary,
  isProjectHierarchy = false,
  activeRoom,
  activeUnit,
  activeWindow,
  onSummaryUpdated,
  onOpenRates,
  onOpenInvoices,
}) {
  const navigate = useNavigate();
  const { project, customer, categorySummary, extraCharges, totals, payments } = summary;
  const [billScope, setBillScope] = useState('project'); // 'window' | 'flat' | 'room' | 'project'
  const [scopeSummary, setScopeSummary] = useState(null);
  const [payMode, setPayMode] = useState('Cash');
  const [payAmount, setPayAmount] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Modals
  const [extraOpen, setExtraOpen] = useState(false);
  const [chargeForm, setChargeForm] = useState({
    title: '',
    chargeType: 'fixed',
    quantity: '1',
    rate: '0',
    percentage: '10',
    baseType: 'all_categories',
    manualBaseAmount: '0',
    fixedAmount: '0',
  });
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountType, setDiscountType] = useState(project.discountType || 'flat');
  const [discountValue, setDiscountValue] = useState(String(project.discountValue || 0));
  const [taxEnabled, setTaxEnabled] = useState(Boolean(project.taxEnabled));
  const [taxPercent, setTaxPercent] = useState(String(project.taxPercent || 18));
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [savedInvoiceBanner, setSavedInvoiceBanner] = useState(null);
  const [savingInvoice, setSavingInvoice] = useState(null);

  useEffect(() => {
    setDiscountType(project.discountType || 'flat');
    setDiscountValue(String(project.discountValue || 0));
    setTaxEnabled(Boolean(project.taxEnabled));
    setTaxPercent(String(project.taxPercent || 18));
  }, [project]);

  const windowTarget = isProjectHierarchy ? activeWindow : activeUnit;

  useEffect(() => {
    if (billScope === 'project') {
      setScopeSummary(null);
      return;
    }
    if (billScope === 'room' && activeRoom?._id) {
      apiRequest(`/rooms/${activeRoom._id}/summary`)
        .then(setScopeSummary)
        .catch(() => setScopeSummary(null));
      return;
    }
    if (billScope === 'flat' && activeUnit?._id) {
      apiRequest(`/units/${activeUnit._id}/summary`)
        .then(setScopeSummary)
        .catch(() => setScopeSummary(null));
      return;
    }
    if (billScope === 'window' && windowTarget?._id) {
      apiRequest(`/units/${windowTarget._id}/summary`)
        .then(setScopeSummary)
        .catch(() => setScopeSummary(null));
      return;
    }
    setScopeSummary(null);
  }, [billScope, activeRoom?._id, activeUnit?._id, windowTarget?._id, summary]);

  const displayedCats =
    billScope === 'project' ? categorySummary : scopeSummary?.categorySummary || [];
  const displayedExtra = billScope === 'project' ? extraCharges : [];
  const displayedTotals =
    billScope === 'project' ? totals : scopeSummary?.totals || { netPayable: 0, totalPaid: 0, remainingBalance: 0 };

  async function handleStatusChange(status) {
    const updated = await apiRequest(`/projects/${project._id}`, {
      method: 'PATCH',
      body: { status },
    });
    onSummaryUpdated(updated);
  }

  async function handleQuickPay(e) {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    setSavingPay(true);
    try {
      const res = await apiRequest(`/projects/${project._id}/payments`, {
        method: 'POST',
        body: { amount: amt, paymentMode: payMode },
      });
      setPayAmount('');
      onSummaryUpdated(res.summary);
    } finally {
      setSavingPay(false);
    }
  }

  async function handleDeletePayment(paymentId) {
    const res = await apiRequest(`/payments/${paymentId}`, { method: 'DELETE' });
    onSummaryUpdated(res.summary);
  }

  async function handleAddExtraCharge(e) {
    e.preventDefault();
    const nextCharges = [
      ...(project.extraCharges || []),
      {
        title: chargeForm.title.trim(),
        chargeType: chargeForm.chargeType,
        quantity: Number(chargeForm.quantity) || 1,
        rate: Number(chargeForm.rate) || 0,
        percentage: Number(chargeForm.percentage) || 0,
        baseType: chargeForm.baseType,
        manualBaseAmount: Number(chargeForm.manualBaseAmount) || 0,
        fixedAmount: Number(chargeForm.fixedAmount) || 0,
      },
    ];
    const updated = await apiRequest(`/projects/${project._id}`, {
      method: 'PATCH',
      body: { extraCharges: nextCharges },
    });
    setExtraOpen(false);
    setChargeForm({
      title: '',
      chargeType: 'fixed',
      quantity: '1',
      rate: '0',
      percentage: '10',
      baseType: 'all_categories',
      manualBaseAmount: '0',
      fixedAmount: '0',
    });
    onSummaryUpdated(updated);
  }

  async function handleRemoveExtra(idx) {
    const nextCharges = (project.extraCharges || []).filter((_, i) => i !== idx);
    const updated = await apiRequest(`/projects/${project._id}`, {
      method: 'PATCH',
      body: { extraCharges: nextCharges },
    });
    onSummaryUpdated(updated);
  }

  async function handleSaveDiscount(e) {
    e.preventDefault();
    const updated = await apiRequest(`/projects/${project._id}`, {
      method: 'PATCH',
      body: {
        discountType,
        discountValue: Number(discountValue) || 0,
        taxEnabled,
        taxPercent: Number(taxPercent) || 0,
      },
    });
    setDiscountOpen(false);
    onSummaryUpdated(updated);
  }

  function handleDownloadExcel() {
    if (billScope === 'window' && windowTarget?._id) {
      openPdfUrl(`/units/${windowTarget._id}/excel`);
    } else if (billScope === 'flat' && activeUnit?._id) {
      openPdfUrl(`/units/${activeUnit._id}/excel`);
    } else if (billScope === 'room' && activeRoom?._id) {
      openPdfUrl(`/rooms/${activeRoom._id}/excel`);
    } else {
      openPdfUrl(`/projects/${project._id}/excel`);
    }
  }

  async function handleSaveSnapshot(andPrint = false) {
    const scopeId =
      billScope === 'window'
        ? windowTarget?._id
        : billScope === 'flat'
        ? activeUnit?._id
        : billScope === 'room'
        ? activeRoom?._id
        : project._id;
    if (!scopeId || savingInvoice) return;

    setSavingInvoice(andPrint ? 'print' : 'save');
    try {
      const inv = await apiRequest(`/projects/${project._id}/invoices`, {
        method: 'POST',
        body: { scopeType: billScope, scopeId, documentType: 'Invoice' },
      });

      if (andPrint) {
        if (project.status === 'Draft' || project.status === 'In Progress') {
          try {
            await apiRequest(`/projects/${project._id}`, {
              method: 'PATCH',
              body: { status: 'Billed' },
            });
          } catch {
            // Non-fatal: invoice snapshot is already saved
          }
        }
        navigate(`/invoices/${inv._id}?autoprint=1&next=new`);
        return;
      }

      setSavedInvoiceBanner(inv);
    } finally {
      setSavingInvoice(null);
    }
  }

  return (
    <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 bg-white lg:border-l border-slate-200 flex flex-col min-h-0 overflow-y-auto lg:overflow-hidden">
      {/* Scope Tabs */}
      <div
        className={`grid ${
          isProjectHierarchy ? 'grid-cols-4' : 'grid-cols-3'
        } bg-[#262930] text-white text-[11px] sm:text-xs font-bold shrink-0`}
      >
        {(isProjectHierarchy
          ? [
              { id: 'window', label: 'Window / Wall' },
              { id: 'flat', label: 'Flat / Room' },
              { id: 'room', label: 'Floor / Area' },
              { id: 'project', label: 'Full Sum-up' },
            ]
          : [
              { id: 'window', label: 'Window / Wall' },
              { id: 'room', label: 'Flat / Room' },
              { id: 'project', label: 'Full Sum-up' },
            ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-sound="tab"
            onClick={() => setBillScope(tab.id)}
            className={`py-2 lg:py-3 px-1 text-center leading-tight transition-colors border-r border-slate-700 last:border-r-0 ${
              billScope === tab.id ? 'bg-red-600 text-white' : 'text-slate-300 hover:bg-slate-700/60'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Info Icon Strip */}
      <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 text-[11px] shrink-0">
        <Link
          to={`/customers/${customer?._id}`}
          className="px-1.5 lg:px-2 py-1.5 lg:py-2 flex flex-col items-center justify-center border-r border-slate-200 hover:bg-white truncate"
          title={customer?.name}
        >
          <User className="h-3.5 w-3.5 text-red-600 mb-0.5" />
          <span className="font-bold text-slate-800 truncate max-w-full">{customer?.name}</span>
        </Link>

        <div className="px-1.5 lg:px-2 py-1.5 lg:py-2 flex flex-col items-center justify-center border-r border-slate-200">
          <FileText className="h-3.5 w-3.5 text-slate-500 mb-0.5" />
          <span className="font-mono font-bold text-slate-800">{project.projectNumber}</span>
        </div>

        <div className="px-1 lg:px-1.5 py-1.5 lg:py-2 flex flex-col items-center justify-center border-r border-slate-200">
          <select
            value={project.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="text-[11px] font-bold text-slate-800 bg-transparent focus:outline-none text-center cursor-pointer"
          >
            <option value="Draft">Draft</option>
            <option value="In Progress">Active</option>
            <option value="Completed">Done</option>
            <option value="Billed">Billed</option>
          </select>
          <span className="text-[10px] text-slate-400">Status</span>
        </div>

        <button
          type="button"
          data-sound="nav"
          onClick={onOpenRates}
          className="px-1.5 lg:px-2 py-1.5 lg:py-2 flex flex-col items-center justify-center bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 mb-0.5" />
          <span>Rates</span>
        </button>
      </div>

      {/* Active Scope Subheader */}
      <div className="px-3 lg:px-3.5 py-1.5 lg:py-2 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between text-xs shrink-0">
        <span className="font-bold text-slate-700 truncate">
          {billScope === 'window'
            ? `Window / Wall: ${windowTarget?.name || 'None'}`
            : billScope === 'flat'
            ? `Flat / Room: ${activeUnit?.name || 'None'}`
            : billScope === 'room'
            ? `${isProjectHierarchy ? 'Floor / Area' : 'Flat / Room'}: ${activeRoom?.name || 'None'}`
            : `All ${isProjectHierarchy ? 'Floors / Areas' : 'Flats / Rooms'} (${summary.rooms.length})`}
        </span>
        <button
          type="button"
          data-sound="nav"
          onClick={onOpenInvoices}
          className="text-red-600 font-bold hover:underline shrink-0 flex items-center gap-1"
        >
          <Receipt className="h-3.5 w-3.5" /> Saved Bills
        </button>
      </div>

      {savedInvoiceBanner && (
        <div className="mx-3 mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center justify-between">
          <span>
            Saved <strong>{savedInvoiceBanner.invoiceNumber}</strong>
          </span>
          <Link to={`/invoices/${savedInvoiceBanner._id}`} className="font-bold underline">
            View
          </Link>
        </div>
      )}

      {/* Receipt Table */}
      <div className="flex-1 min-h-[135px] lg:min-h-0 overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-white border-b border-slate-200 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="py-2 px-3 text-left">Work / Category</th>
              <th className="py-2 px-2 text-right">Qty</th>
              <th className="py-2 px-3 text-right">Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {displayedCats.length === 0 && displayedExtra.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-10 text-center text-slate-400">
                  No measurements in this{' '}
                  {billScope === 'window'
                    ? 'window / wall'
                    : billScope === 'flat'
                    ? 'flat / room'
                    : billScope === 'room'
                    ? isProjectHierarchy
                      ? 'floor / area'
                      : 'flat / room'
                    : 'project'}{' '}
                  yet.
                </td>
              </tr>
            ) : (
              <>
                {displayedCats.map((cat) => (
                  <tr key={cat.categoryName} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">{cat.categoryName}</div>
                      {cat.calculationType !== 'manual_amount' && (
                        <div className="text-[10px] text-slate-400">
                          Rate: {formatINR(cat.rate)} / {cat.unitLabel}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 whitespace-nowrap">
                      {formatQty(cat.totalQuantity)} {cat.unitLabel}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatINR(cat.totalAmount)}
                    </td>
                  </tr>
                ))}

                {displayedExtra.map((ch, idx) => (
                  <tr key={`${ch.title}-${idx}`} className="bg-amber-50/50">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                        {ch.title}
                        <button
                          type="button"
                          data-sound="delete"
                          onClick={() => handleRemoveExtra(idx)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Remove charge"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {ch.chargeType === 'quantity_rate'
                          ? `${formatQty(ch.quantity)} × ${formatINR(ch.rate)}`
                          : ch.chargeType === 'percentage'
                          ? `${ch.percentage}% surcharge`
                          : 'Fixed charge'}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-500">
                      {ch.chargeType === 'percentage' ? `${ch.percentage}%` : '-'}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900">
                      {formatINR(ch.computedAmount)}
                    </td>
                  </tr>
                ))}
              </>
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Dark Checkout Panel (Exact KalasPOS footer pattern) */}
      <div className="bg-[#22252A] text-white p-2.5 lg:p-3.5 space-y-2 lg:space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {billScope === 'project' && (
            <>
              <button
                type="button"
                data-sound="add"
                onClick={() => setExtraOpen(true)}
                className="rounded-md bg-red-600 hover:bg-red-700 px-2 lg:px-2.5 py-1 text-[10px] lg:text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="h-3 w-3 shrink-0" /> Extra Charge
              </button>
              <button
                type="button"
                data-sound="click"
                onClick={() => setDiscountOpen(true)}
                className="rounded-md bg-slate-700 hover:bg-slate-600 px-2 lg:px-2.5 py-1 text-[10px] lg:text-[11px] font-semibold whitespace-nowrap"
              >
                Discount / GST
              </button>
            </>
          )}
          <button
            type="button"
            data-sound="click"
            onClick={() => setPaymentsOpen(true)}
            className="rounded-md bg-slate-700 hover:bg-slate-600 px-2 lg:px-2.5 py-1 text-[10px] lg:text-[11px] font-semibold flex items-center gap-1 ml-auto whitespace-nowrap"
          >
            <History className="h-3 w-3 text-emerald-400 shrink-0" />
            Payments ({payments.length})
          </button>
        </div>

        {/* Totals Display */}
        <div className="flex items-center lg:items-baseline justify-between gap-2 pt-1 border-t border-slate-700">
          <div className="whitespace-nowrap">
            <span className="text-xs lg:text-sm font-bold text-slate-300">Total </span>
            <span className="text-lg lg:text-xl font-black text-amber-400">
              {formatINR(displayedTotals.netPayable)}
            </span>
          </div>
          {billScope === 'project' && (
            <div className="flex items-center gap-2 lg:block text-right text-[11px] lg:text-xs whitespace-nowrap">
              <div className="text-emerald-400 font-semibold">
                Paid: {formatINR(totals.totalPaid)}
              </div>
              <div className="text-rose-400 font-extrabold">
                Bal: {formatINR(totals.remainingBalance)}
              </div>
            </div>
          )}
        </div>

        {/* Payment Mode Quick Bar (Project Scope) */}
        {billScope === 'project' && (
          <form onSubmit={handleQuickPay} className="space-y-1.5 lg:space-y-2 pt-0.5 lg:pt-1">
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-300">
              {['Cash', 'UPI', 'Bank Transfer', 'Cheque'].map((mode) => (
                <label key={mode} className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="radio"
                    name="quickPayMode"
                    checked={payMode === mode}
                    onChange={() => setPayMode(mode)}
                    className="accent-red-500"
                  />
                  <span>{mode === 'Bank Transfer' ? 'Bank' : mode}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="number"
                min="1"
                step="any"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Enter payment ₹..."
                className="flex-1 min-w-0 rounded-md bg-slate-800 border border-slate-600 px-2.5 py-1.5 text-xs text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                data-sound="pay"
                disabled={savingPay || !payAmount}
                className="shrink-0 whitespace-nowrap rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-white flex items-center gap-1"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Pay
              </button>
            </div>
          </form>
        )}

        {/* Bottom Primary Action Buttons (Exact KalasPOS style) */}
        <div className="grid grid-cols-3 gap-1.5 pt-0.5 lg:pt-1">
          <button
            type="button"
            data-sound="save"
            disabled={Boolean(savingInvoice)}
            onClick={() => handleSaveSnapshot(false)}
            className="rounded-md bg-slate-700 hover:bg-slate-600 active:scale-95 disabled:opacity-60 py-1.5 lg:py-2 px-1 text-[11px] lg:text-xs font-bold text-white flex items-center justify-center gap-1 shadow-xs whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5 shrink-0" />
            <span>{savingInvoice === 'save' ? 'Saving...' : 'Save Bill'}</span>
          </button>
          <button
            type="button"
            data-sound="print"
            disabled={Boolean(savingInvoice)}
            onClick={() => handleSaveSnapshot(true)}
            className="rounded-md bg-red-600 hover:bg-red-700 active:scale-95 disabled:opacity-60 py-1.5 lg:py-2 px-1 text-[11px] lg:text-xs font-bold text-white flex items-center justify-center gap-1 shadow-xs whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            <span>{savingInvoice === 'print' ? 'Saving...' : 'Save & Print'}</span>
          </button>
          <button
            type="button"
            data-sound="pdf"
            onClick={handleDownloadExcel}
            className="rounded-md bg-emerald-600 hover:bg-emerald-700 active:scale-95 py-1.5 lg:py-2 px-1 text-[11px] lg:text-xs font-bold text-white flex items-center justify-center gap-1 shadow-xs whitespace-nowrap"
            title="Download Architect Measurement Sheet (Excel without amounts)"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Extra Charge Modal */}
      <Modal
        open={extraOpen}
        onClose={() => setExtraOpen(false)}
        title="Add Extra Charge / Labor / %"
        subtitle="Mistri + Kuli, 10% Lifting Charge, Marble Repolishing, etc."
      >
        <form onSubmit={handleAddExtraCharge} className="space-y-3">
          <input
            type="text"
            value={chargeForm.title}
            onChange={(e) => setChargeForm({ ...chargeForm, title: e.target.value })}
            placeholder="Title (e.g. Mistri + Kuli)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <select
            value={chargeForm.chargeType}
            onChange={(e) => setChargeForm({ ...chargeForm, chargeType: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="fixed">Fixed Amount (₹)</option>
            <option value="quantity_rate">Quantity × Rate</option>
            <option value="percentage">Percentage (%)</option>
          </select>

          {chargeForm.chargeType === 'fixed' && (
            <input
              type="number"
              step="any"
              value={chargeForm.fixedAmount}
              onChange={(e) => setChargeForm({ ...chargeForm, fixedAmount: e.target.value })}
              placeholder="Amount ₹"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              required
            />
          )}

          {chargeForm.chargeType === 'quantity_rate' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                value={chargeForm.quantity}
                onChange={(e) => setChargeForm({ ...chargeForm, quantity: e.target.value })}
                placeholder="Qty"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              <input
                type="number"
                step="any"
                value={chargeForm.rate}
                onChange={(e) => setChargeForm({ ...chargeForm, rate: e.target.value })}
                placeholder="Rate ₹"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          )}

          {chargeForm.chargeType === 'percentage' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="any"
                  value={chargeForm.percentage}
                  onChange={(e) => setChargeForm({ ...chargeForm, percentage: e.target.value })}
                  placeholder="%"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <select
                  value={chargeForm.baseType}
                  onChange={(e) => setChargeForm({ ...chargeForm, baseType: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-sm bg-white"
                >
                  <option value="all_categories">All Categories Subtotal</option>
                  <option value="manual_base">Custom Base Amount</option>
                </select>
              </div>
              {chargeForm.baseType === 'manual_base' && (
                <input
                  type="number"
                  step="any"
                  value={chargeForm.manualBaseAmount}
                  onChange={(e) => setChargeForm({ ...chargeForm, manualBaseAmount: e.target.value })}
                  placeholder="Base ₹"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setExtraOpen(false)} className="rounded-lg border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">
              Add Charge
            </button>
          </div>
        </form>
      </Modal>

      {/* Discount / GST Modal */}
      <Modal open={discountOpen} onClose={() => setDiscountOpen(false)} title="Discount & GST">
        <form onSubmit={handleSaveDiscount} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="flat">Flat Discount (₹)</option>
              <option value="percent">Percent Discount (%)</option>
            </select>
            <input
              type="number"
              min="0"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={taxEnabled}
              onChange={(e) => setTaxEnabled(e.target.checked)}
            />
            Apply GST
          </label>
          {taxEnabled && (
            <input
              type="number"
              min="0"
              step="0.5"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              placeholder="GST %"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDiscountOpen(false)} className="rounded-lg border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">
              Apply
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment History Modal */}
      <Modal
        open={paymentsOpen}
        onClose={() => setPaymentsOpen(false)}
        title="Payment History"
        subtitle={`Total: ${formatINR(totals.netPayable)} • Paid: ${formatINR(totals.totalPaid)} • Balance: ${formatINR(totals.remainingBalance)}`}
      >
        {payments.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">No payments recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {payments.map((pay) => (
              <div key={pay._id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-bold text-emerald-700">{formatINR(pay.amount)}</div>
                  <div className="text-xs text-slate-500">
                    {formatDate(pay.paymentDate)} • {pay.paymentMode}
                    {pay.note ? ` • ${pay.note}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePayment(pay._id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Delete payment"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </aside>
  );
}
