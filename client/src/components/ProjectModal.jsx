import React, { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import { apiRequest } from '../api/client.js';

export default function ProjectModal({ open, onClose, preselectedCustomerId = '', onCreated }) {
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [projectName, setProjectName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [billDate, setBillDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setProjectName('');
    setSiteAddress('');
    setNotes('');
    setCustomerName('');
    setCustomerMobile('');
    setBillDate(new Date().toISOString().slice(0, 10));

    if (preselectedCustomerId) {
      apiRequest(`/customers/${preselectedCustomerId}`)
        .then((res) => {
          if (res?.customer) {
            setCustomerName(res.customer.name || '');
            setCustomerMobile(res.customer.mobile || '');
            setSiteAddress(res.customer.address || '');
          }
        })
        .catch(() => {});
    }
  }, [open, preselectedCustomerId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      let targetCustomerId = preselectedCustomerId;
      if (!targetCustomerId) {
        const createdCustomer = await apiRequest('/customers', {
          method: 'POST',
          body: {
            name: customerName.trim(),
            mobile: customerMobile.trim(),
            address: siteAddress.trim(),
          },
        });
        targetCustomerId = createdCustomer._id;
      }

      const created = await apiRequest('/projects', {
        method: 'POST',
        body: {
          customerId: targetCustomerId,
          projectName,
          siteAddress,
          billDate,
          notes,
        },
      });
      onCreated?.(created);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create New Project / Bill"
      subtitle="Create a new bill and add rooms or areas from the workspace."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            Customer Name <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Rishikesh Wakchaure"
            disabled={Boolean(preselectedCustomerId)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-100"
            required
            autoFocus={!preselectedCustomerId}
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            Customer Number
          </label>
          <input
            type="text"
            value={customerMobile}
            onChange={(e) => setCustomerMobile(e.target.value)}
            placeholder="e.g. 9322330456"
            disabled={Boolean(preselectedCustomerId)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-100"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">
            Project / Site / Bill Name <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="e.g. Bill No 2 - Windows & Washrooms"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Bill Date
            </label>
            <input
              type="date"
              value={billDate}
              onChange={(e) => setBillDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Site Address
            </label>
            <input
              type="text"
              value={siteAddress}
              onChange={(e) => setSiteAddress(e.target.value)}
              placeholder="Site or residence address"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional project notes"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !customerName.trim()}
            className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {saving ? 'Creating...' : 'Create & Open Workspace'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
