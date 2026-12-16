import React, { useEffect, useState } from 'react';
import { Plus, Trash2, FileDown, Receipt, Pencil, History, CheckCircle2 } from 'lucide-react';
import { apiRequest, openPdfUrl } from '../api/client.js';
import { formatINR, formatQty, formatDate } from '../utils/formatters.js';
import Modal from './Modal.jsx';
import ConfirmModal from './ConfirmModal.jsx';

export default function ProjectSumUp({ summary, onSummaryUpdated, onInvoiceCreated }) {
  const { project, categorySummary, extraCharges, totals, payments } = summary;

  // Extra charge modal state
  const [chargeModalOpen, setChargeModalOpen] = useState(false);
  const [chargeForm, setChargeForm] = useState({
    title: '',
    chargeType: 'fixed',
    quantity: '1',
    rate: '0',
    percentage: '10',
    baseType: 'all_categories',
    manualBaseAmount: '0',
    fixedAmount: '0',
    isDeduction: false,
    note: '',
  });

  // Discount / Tax edit
  const [discountType, setDiscountType] = useState(project.discountType || 'flat');
  const [discountValue, setDiscountValue] = useState(String(project.discountValue || 0));
  const [taxEnabled, setTaxEnabled] = useState(Boolean(project.taxEnabled));
  const [taxPercent, setTaxPercent] = useState(String(project.taxPercent || 18));

  // Payment form
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMode, setPayMode] = useState('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [paySaving, setPaySaving] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [deletingPayment, setDeletingPayment] = useState(null);

  // Audit logs
  const [auditLogs, setAuditLogs] = useState([]);
  const [showAudit, setShowAudit] = useState(false);

  useEffect(() => {
    setDiscountType(project.discountType || 'flat');
    setDiscountValue(String(project.discountValue || 0));
    setTaxEnabled(Boolean(project.taxEnabled));
    setTaxPercent(String(project.taxPercent || 18));
  }, [project]);

  async function loadAuditLogs() {
    const logs = await apiRequest(`/projects/${project._id}/audit-logs`);
    setAuditLogs(logs);
  }

  async function handleAddExtraCharge(e) {
    e.preventDefault();
    const newCharge = {
      title: chargeForm.title.trim(),
      chargeType: chargeForm.chargeType,
      quantity: Number(chargeForm.quantity) || 1,
      rate: Number(chargeForm.rate) || 0,
      percentage: Number(chargeForm.percentage) || 0,
      baseType: chargeForm.baseType,
      manualBaseAmount: Number(chargeForm.manualBaseAmount) || 0,
      fixedAmount: Number(chargeForm.fixedAmount) || 0,
      isDeduction: Boolean(chargeForm.isDeduction),
      note: chargeForm.note.trim(),
    };
    const nextCharges = [...(project.extraCharges || []), newCharge];
    const updated = await apiRequest(`/projects/${project._id}`, {
      method: 'PATCH',
      body: { extraCharges: nextCharges },
    });
    setChargeModalOpen(false);
    setChargeForm({
      title: '',
      chargeType: 'fixed',
      quantity: '1',
      rate: '0',
      percentage: '10',
      baseType: 'all_categories',
      manualBaseAmount: '0',
      fixedAmount: '0',
      isDeduction: false,
      note: '',
    });
    onSummaryUpdated(updated);
  }

  async function removeExtraCharge(index) {
    const nextCharges = (project.extraCharges || []).filter((_, i) => i !== index);
    const updated = await apiRequest(`/projects/${project._id}`, {
      method: 'PATCH',
      body: { extraCharges: nextCharges },
    });
    onSummaryUpdated(updated);
  }

  async function saveDiscountTax() {
    const updated = await apiRequest(`/projects/${project._id}`, {
      method: 'PATCH',
      body: {
        discountType,
        discountValue: Number(discountValue) || 0,
        taxEnabled,
        taxPercent: Number(taxPercent) || 0,
      },
    });
    onSummaryUpdated(updated);
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!payAmount || Number(payAmount) <= 0) return;
    setPaySaving(true);
    try {
      const res = await apiRequest(`/projects/${project._id}/payments`, {
        method: 'POST',
        body: {
          amount: Number(payAmount),
          paymentDate: payDate,
          paymentMode: payMode,
          reference: payRef,
          note: payNote,
        },
      });
      setPayAmount('');
      setPayRef('');
      setPayNote('');
      onSummaryUpdated(res.summary);
      if (showAudit) loadAuditLogs();
    } finally {
      setPaySaving(false);
    }
  }

  async function handleSaveEditPayment(e) {
    e.preventDefault();
    if (!editingPayment) return;
    const res = await apiRequest(`/payments/${editingPayment._id}`, {
      method: 'PATCH',
      body: {
        amount: Number(editingPayment.amount),
        paymentDate: editingPayment.paymentDate,
        paymentMode: editingPayment.paymentMode,
        reference: editingPayment.reference,
        note: editingPayment.note,
      },
    });
    setEditingPayment(null);
    onSummaryUpdated(res.summary);
    if (showAudit) loadAuditLogs();
  }

  async function handleDeletePayment() {
    if (!deletingPayment) return;
    const res = await apiRequest(`/payments/${deletingPayment._id}`, { method: 'DELETE' });
    setDeletingPayment(null);
    onSummaryUpdated(res.summary);
    if (showAudit) loadAuditLogs();
  }

  async function handleGenerateProjectInvoice() {
    const inv = await apiRequest(`/projects/${project._id}/invoices`, {
      method: 'POST',
      body: { scopeType: 'project', documentType: 'Invoice' },
    });
    onInvoiceCreated?.(inv);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left 7 cols: Consolidated Sum-up Sheet */}
      <div className="xl:col-span-7 space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-100 bg-slate-50">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">
                * Sum-up * — Consolidated Category Bill
              </h3>
              <p className="text-xs text-slate-500">
                Automatically combined from all Rooms, Windows, and Units.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChargeModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" /> Add Extra / Labor / % Charge
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/70 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Work / Category</th>
                  <th className="px-4 py-3 text-right">Total Qty</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categorySummary.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500">
                      No measurements recorded yet.
                    </td>
                  </tr>
                ) : (
                  categorySummary.map((cat) => (
                    <tr key={cat.categoryName} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-900">{cat.categoryName}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">
                        {formatQty(cat.totalQuantity)} {cat.unitLabel}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {cat.calculationType === 'manual_amount' ? '-' : formatINR(cat.rate)}
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-slate-900">
                        {formatINR(cat.totalAmount)}
                      </td>
                    </tr>
                  ))
                )}

                {extraCharges.map((ch, idx) => (
                  <tr key={`${ch.title}-${idx}`} className="bg-amber-50/40">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        {ch.title}
                        <button
                          type="button"
                          onClick={() => removeExtraCharge(idx)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Remove extra charge"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {ch.note && <div className="text-xs text-slate-500">{ch.note}</div>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">
                      {ch.chargeType === 'quantity_rate'
                        ? `${formatQty(ch.quantity)} no`
                        : ch.chargeType === 'percentage'
                        ? `${ch.percentage}%`
                        : 'Fixed'}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-600">
                      {ch.chargeType === 'quantity_rate' ? formatINR(ch.rate) : '-'}
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-slate-900">
                      {formatINR(ch.computedAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Discount & Tax Quick Controls */}
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 space-y-3">
            <div className="flex flex-wrap items-end gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Discount</label>
                <div className="flex">
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value)}
                    className="rounded-l-lg border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value="flat">₹ Flat</option>
                    <option value="percent">%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-20 rounded-r-lg border border-l-0 border-slate-300 bg-white px-2 py-1.5 font-mono"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 py-1.5">
                <input
                  type="checkbox"
                  checked={taxEnabled}
                  onChange={(e) => setTaxEnabled(e.target.checked)}
                />
                Apply GST
              </label>

              {taxEnabled && (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">GST %</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(e.target.value)}
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={saveDiscountTax}
                className="rounded-lg bg-slate-800 px-3 py-1.5 font-semibold text-white hover:bg-slate-700"
              >
                Apply Adjustments
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Categories + Extra Charges</span>
                <span className="font-semibold">{formatINR(totals.grossTotal)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-rose-700">
                  <span>Discount (-)</span>
                  <span>-{formatINR(totals.discountAmount)}</span>
                </div>
              )}
              {totals.taxAmount > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>GST ({project.taxPercent}%)</span>
                  <span>+{formatINR(totals.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-extrabold text-blue-950 pt-1">
                <span>Total Amount</span>
                <span>{formatINR(totals.netPayable)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-emerald-700">
                <span>Partial Payments Received</span>
                <span>-{formatINR(totals.totalPaid)}</span>
              </div>
              <div className="flex justify-between text-xl font-extrabold text-rose-700 pt-1 border-t border-slate-200">
                <span>Remaining Balance</span>
                <span>{formatINR(totals.remainingBalance)} /-</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => openPdfUrl(`/projects/${project._id}/pdf`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <FileDown className="h-4 w-4" /> Download Full Project PDF
              </button>
              <button
                type="button"
                onClick={handleGenerateProjectInvoice}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Receipt className="h-4 w-4" /> Save Immutable Final Invoice
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right 5 cols: Payments & Audit Log */}
      <div className="xl:col-span-5 space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900">
            Record Partial / Full Payment
          </h3>
          <form onSubmit={handleRecordPayment} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="e.g. 50000"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mode</label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Reference</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Txn ID / Cheque No"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Note (optional)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={paySaving}
              className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {paySaving ? 'Recording...' : 'Save Payment'}
            </button>
          </form>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm">
              Payment History ({payments.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                const next = !showAudit;
                setShowAudit(next);
                if (next) loadAuditLogs();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              <History className="h-3.5 w-3.5" /> {showAudit ? 'Hide Audit Log' : 'Audit History'}
            </button>
          </div>

          {payments.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No payments recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {payments.map((pay) => (
                <div key={pay._id} className="px-5 py-3 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-bold text-emerald-700">{formatINR(pay.amount)}</div>
                    <div className="text-xs text-slate-500">
                      {formatDate(pay.paymentDate)} • {pay.paymentMode}
                      {pay.reference ? ` • ${pay.reference}` : ''}
                    </div>
                    {pay.note && <div className="text-xs text-slate-400">{pay.note}</div>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPayment({
                          ...pay,
                          paymentDate: new Date(pay.paymentDate).toISOString().slice(0, 10),
                        })
                      }
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingPayment(pay)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {showAudit && (
            <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-2 max-h-60 overflow-y-auto">
              <div className="text-xs font-bold uppercase text-slate-500">Audit Trail</div>
              {auditLogs.length === 0 ? (
                <div className="text-xs text-slate-500">No audit entries yet.</div>
              ) : (
                auditLogs.map((log) => (
                  <div key={log._id} className="text-xs text-slate-700 border-l-2 border-blue-400 pl-2">
                    <span className="font-semibold">{log.summary}</span>
                    <div className="text-[10px] text-slate-400">
                      {formatDate(log.createdAt)} • {log.actorName}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Extra Charge Modal */}
      <Modal
        open={chargeModalOpen}
        onClose={() => setChargeModalOpen(false)}
        title="Add Extra Charge / Labor / % Surcharge"
        subtitle="For items like Mistri + Kuli, 10% Lifting Charge, or Marble Repolishing."
      >
        <form onSubmit={handleAddExtraCharge} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              value={chargeForm.title}
              onChange={(e) => setChargeForm({ ...chargeForm, title: e.target.value })}
              placeholder="e.g. Mistri + Kuli, 10% lifting chrg, Marble repolishing"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Charge Type</label>
            <select
              value={chargeForm.chargeType}
              onChange={(e) => setChargeForm({ ...chargeForm, chargeType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="fixed">Fixed / Lump-sum Amount (e.g. ₹70,000)</option>
              <option value="quantity_rate">Quantity × Rate (e.g. 3 × ₹2,000)</option>
              <option value="percentage">Percentage % (e.g. 10% Lifting Charge)</option>
            </select>
          </div>

          {chargeForm.chargeType === 'fixed' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                step="any"
                value={chargeForm.fixedAmount}
                onChange={(e) => setChargeForm({ ...chargeForm, fixedAmount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                required
              />
            </div>
          )}

          {chargeForm.chargeType === 'quantity_rate' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Quantity / Days</label>
                <input
                  type="number"
                  step="any"
                  value={chargeForm.quantity}
                  onChange={(e) => setChargeForm({ ...chargeForm, quantity: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Rate (₹)</label>
                <input
                  type="number"
                  step="any"
                  value={chargeForm.rate}
                  onChange={(e) => setChargeForm({ ...chargeForm, rate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
          )}

          {chargeForm.chargeType === 'percentage' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Percentage (%)</label>
                  <input
                    type="number"
                    step="any"
                    value={chargeForm.percentage}
                    onChange={(e) => setChargeForm({ ...chargeForm, percentage: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Applies To</label>
                  <select
                    value={chargeForm.baseType}
                    onChange={(e) => setChargeForm({ ...chargeForm, baseType: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                  >
                    <option value="all_categories">All Categories Subtotal</option>
                    <option value="manual_base">Custom Base Amount</option>
                  </select>
                </div>
              </div>
              {chargeForm.baseType === 'manual_base' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Base Amount (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={chargeForm.manualBaseAmount}
                    onChange={(e) =>
                      setChargeForm({ ...chargeForm, manualBaseAmount: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              )}
            </div>
          )}

          <input
            type="text"
            value={chargeForm.note}
            onChange={(e) => setChargeForm({ ...chargeForm, note: e.target.value })}
            placeholder="Note (optional)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setChargeModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Add to Sum-up
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Payment Modal */}
      <Modal
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
        title="Edit Payment Record"
      >
        {editingPayment && (
          <form onSubmit={handleSaveEditPayment} className="space-y-3">
            <input
              type="number"
              step="any"
              value={editingPayment.amount}
              onChange={(e) => setEditingPayment({ ...editingPayment, amount: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              required
            />
            <input
              type="date"
              value={editingPayment.paymentDate}
              onChange={(e) =>
                setEditingPayment({ ...editingPayment, paymentDate: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={editingPayment.paymentMode}
              onChange={(e) =>
                setEditingPayment({ ...editingPayment, paymentMode: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cheque">Cheque</option>
              <option value="Other">Other</option>
            </select>
            <input
              type="text"
              value={editingPayment.note || ''}
              onChange={(e) => setEditingPayment({ ...editingPayment, note: e.target.value })}
              placeholder="Note"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPayment(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Save Payment
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deletingPayment)}
        onClose={() => setDeletingPayment(null)}
        onConfirm={handleDeletePayment}
        title="Delete Payment"
        message={`Delete payment of ${formatINR(deletingPayment?.amount)}? Remaining balance will be recalculated and logged in the audit trail.`}
      />
    </div>
  );
}
