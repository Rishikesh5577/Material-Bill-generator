import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  MinusCircle,
  Check,
  X,
  Layers,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatINR, formatQty, previewFeetInches, previewRowQuantity } from '../utils/formatters.js';
import { playSound } from '../utils/sounds.js';
import { useApp } from '../context/AppContext.jsx';
import Modal from './Modal.jsx';
import ConfirmModal from './ConfirmModal.jsx';

const BADGE_COLORS = [
  'bg-emerald-50 text-emerald-800 border-emerald-200',
  'bg-red-50 text-red-800 border-red-200',
  'bg-blue-50 text-blue-800 border-blue-200',
  'bg-amber-50 text-amber-800 border-amber-200',
  'bg-purple-50 text-purple-800 border-purple-200',
  'bg-teal-50 text-teal-800 border-teal-200',
];

function ActiveEntryBar({
  group,
  unitGroups,
  selectedGroupId,
  onSelectGroup,
  onOpenAddCategory,
  calculationMode,
  onUpdated,
}) {
  const calcType = group.calculationTypeSnapshot;
  const isDimensionType = calcType === 'feet_inches_nag' || calcType === 'length_width';

  const [lengthInput, setLengthInput] = useState('');
  const [widthInput, setWidthInput] = useState(calcType === 'feet_inches_nag' ? '1' : '');
  const [nag, setNag] = useState('');
  const [manualValue, setManualValue] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [editingRate, setEditingRate] = useState(false);
  const [rateVal, setRateVal] = useState(String(group.rateSnapshot || 0));

  const primaryInputRef = useRef(null);
  const formRef = useRef(null);

  useEffect(() => {
    setWidthInput(calcType === 'feet_inches_nag' ? '1' : '');
    setError('');
    setEditingRate(false);
    setRateVal(String(group.rateSnapshot || 0));
    setTimeout(() => primaryInputRef.current?.focus(), 40);
  }, [group._id, calcType]);

  const lenPreview = useMemo(
    () => (isDimensionType ? previewFeetInches(lengthInput, calculationMode) : null),
    [isDimensionType, lengthInput, calculationMode]
  );
  const widPreview = useMemo(
    () => (calcType === 'length_width' ? previewFeetInches(widthInput, calculationMode) : null),
    [calcType, widthInput, calculationMode]
  );

  const liveResult = useMemo(() => {
    if (calcType === 'manual_amount') {
      const a = Number(manualAmount);
      return Number.isFinite(a) && manualAmount !== '' ? a : null;
    }
    return previewRowQuantity(
      {
        lengthInput,
        widthInput,
        nag,
        manualValue: calcType === 'manual_measurement' ? manualValue : null,
        isDeduction: false,
      },
      calcType,
      calculationMode
    );
  }, [calcType, lengthInput, widthInput, nag, manualValue, manualAmount, calculationMode]);

  async function saveRate() {
    const res = await apiRequest(`/measurement-groups/${group._id}`, {
      method: 'PATCH',
      body: { rateSnapshot: Number(rateVal) || 0 },
    });
    setEditingRate(false);
    onUpdated(res.summary);
  }

  async function submitRow(deduct = false) {
    if (formRef.current && !formRef.current.reportValidity()) return;
    setError('');
    setSubmitting(true);
    try {
      const body = {
        label: deduct ? 'Deduction' : group.categoryNameSnapshot,
        isDeduction: deduct,
      };
      if (isDimensionType) {
        body.lengthInput = lengthInput;
        body.widthInput = calcType === 'feet_inches_nag' && !widthInput ? '1' : widthInput;
        body.nag = nag === '' ? 1 : Number(nag);
      } else if (calcType === 'quantity_rate') {
        body.nag = Number(nag);
      } else if (calcType === 'manual_measurement') {
        body.manualValue = Number(manualValue);
      } else if (calcType === 'manual_amount') {
        body.manualAmount = Number(manualAmount);
      }

      const res = await apiRequest(`/measurement-groups/${group._id}/rows`, {
        method: 'POST',
        body,
      });
      setLengthInput('');
      setWidthInput(calcType === 'feet_inches_nag' ? '1' : '');
      setNag('');
      setManualValue('');
      setManualAmount('');
      onUpdated(res.summary);
      setTimeout(() => primaryInputRef.current?.focus(), 30);
    } catch (err) {
      playSound('error');
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const liveAmount = useMemo(() => {
    if (liveResult === null) return null;
    if (calcType === 'manual_amount') return liveResult;
    return Math.round(liveResult * (Number(group.rateSnapshot) || 0));
  }, [liveResult, calcType, group.rateSnapshot]);

  return (
    <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
      {/* Category Dropdown Header */}
      <div className="@container flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 bg-slate-50 border-b border-slate-200 px-2.5 sm:px-4 py-2 sm:py-3">
        <div className="flex items-center sm:flex-wrap gap-1.5 sm:gap-2 flex-1 min-w-0 sm:min-w-[210px]">
          <label
            htmlFor="active-category-select"
            className="hidden sm:inline text-xs font-bold uppercase tracking-wide text-slate-600 shrink-0"
          >
            Category
          </label>
          <select
            id="active-category-select"
            value={selectedGroupId}
            onChange={(e) => {
              if (e.target.value === '__add_new__') {
                onOpenAddCategory();
                return;
              }
              onSelectGroup(e.target.value);
            }}
            className="flex-1 min-w-0 sm:min-w-[150px] @lg:flex-initial @lg:min-w-[220px] max-w-full rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-slate-900 shadow-2xs focus:border-slate-800 focus:outline-none cursor-pointer"
          >
            {unitGroups.map((g) => (
              <option key={g._id} value={g._id}>
                {g.categoryNameSnapshot} ({formatINR(g.rateSnapshot)}/{g.unitLabelSnapshot || 'ft'})
              </option>
            ))}
            <option value="__add_new__">+ Add Category...</option>
          </select>

          <button
            type="button"
            data-sound="add"
            onClick={onOpenAddCategory}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white hover:border-red-500 px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-bold text-slate-600 hover:text-red-600 transition-colors shrink-0 whitespace-nowrap"
            title="Add another work category to this flat / room"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="sm:hidden">Cat</span>
            <span className="hidden sm:inline">Add Category</span>
          </button>
        </div>

        {/* Editable Rate Pill */}
        <div className="flex items-center gap-1.5 shrink-0">
          {editingRate ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 sm:px-2.5 py-1">
              <span className="text-[11px] sm:text-xs text-slate-500 font-semibold">
                <span className="sm:hidden">₹:</span>
                <span className="hidden sm:inline">Rate ₹:</span>
              </span>
              <input
                type="number"
                value={rateVal}
                onChange={(e) => setRateVal(e.target.value)}
                className="w-16 sm:w-20 rounded border border-slate-300 px-2 py-0.5 text-xs font-mono bg-white"
              />
              <button type="button" data-sound="save" onClick={saveRate} className="text-emerald-700 p-0.5" title="Save rate">
                <Check className="h-4 w-4" />
              </button>
              <button type="button" data-sound="click" onClick={() => setEditingRate(false)} className="text-slate-400 p-0.5" title="Cancel">
                <X className="h-4 w-4" />
              </button>
            </span>
          ) : (
            <button
              type="button"
              data-sound="edit"
              onClick={() => setEditingRate(true)}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-slate-200 bg-white px-2 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:text-slate-900 whitespace-nowrap"
              title="Click to edit rate for this category"
            >
              <span>
                <span className="hidden sm:inline">Rate: </span>
                {formatINR(group.rateSnapshot)}/{group.unitLabelSnapshot || 'ft'}
              </span>
              <Pencil className="h-3 w-3 text-slate-400" />
            </button>
          )}
        </div>
      </div>

      {/* Responsive Equation-style Measurement Entry Row */}
      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          submitRow(false);
        }}
        className="@container p-2.5 sm:p-4 space-y-2 sm:space-y-2.5"
      >
        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-start gap-2 sm:gap-3">
          {/* Measurement Inputs Group */}
          <div className="flex items-start gap-1.5 sm:gap-2 flex-1 min-w-[min(100%,155px)] sm:min-w-[min(100%,230px)] @2xl:flex-initial">
            {isDimensionType && (
              <>
                <div className="flex-1 min-w-[74px] sm:min-w-0 @2xl:w-24 @3xl:w-28 @2xl:flex-initial">
                  <label className="block text-[10px] sm:text-[11px] font-bold text-slate-600 mb-0.5 sm:mb-1 leading-4 truncate">
                    Length (Ft.In)
                  </label>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    inputMode="decimal"
                    value={lengthInput}
                    onChange={(e) => setLengthInput(e.target.value)}
                    placeholder="e.g. 2.9"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-mono focus:border-slate-800 focus:outline-none"
                  />
                  {lenPreview && (
                    <div
                      className={`text-[10px] sm:text-[11px] mt-0.5 sm:mt-1 font-semibold ${
                        lenPreview.valid ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {lenPreview.label}
                    </div>
                  )}
                </div>

                {calcType === 'length_width' && (
                  <>
                    <span className="mt-4 sm:mt-5 inline-flex h-[34px] sm:h-[38px] items-center text-slate-400 font-bold text-sm sm:text-base shrink-0">
                      ×
                    </span>
                    <div className="flex-1 min-w-[74px] sm:min-w-0 @2xl:w-24 @3xl:w-28 @2xl:flex-initial">
                      <label className="block text-[10px] sm:text-[11px] font-bold text-slate-600 mb-0.5 sm:mb-1 leading-4 truncate">
                        Width (Ft.In)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={widthInput}
                        onChange={(e) => setWidthInput(e.target.value)}
                        placeholder="e.g. 2.8"
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-mono focus:border-slate-800 focus:outline-none"
                      />
                      {widPreview && (
                        <div
                          className={`text-[10px] sm:text-[11px] mt-0.5 sm:mt-1 font-semibold ${
                            widPreview.valid ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {widPreview.label}
                        </div>
                      )}
                    </div>
                  </>
                )}

                <span className="mt-4 sm:mt-5 inline-flex h-[34px] sm:h-[38px] items-center text-slate-400 font-bold text-sm sm:text-base shrink-0">
                  ×
                </span>

                <div className="w-[52px] sm:w-[74px] shrink-0">
                  <label className="block text-[10px] sm:text-[11px] font-bold text-slate-600 mb-0.5 sm:mb-1 leading-4 truncate">
                    <span className="sm:hidden">Nag</span>
                    <span className="hidden sm:inline">Nag (Qty)</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={nag}
                    onChange={(e) => setNag(e.target.value)}
                    placeholder="Qty"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-mono focus:border-slate-800 focus:outline-none"
                  />
                </div>
              </>
            )}

            {calcType === 'manual_measurement' && (
              <div className="flex-1 min-w-[110px] sm:min-w-[140px] @2xl:w-44 @2xl:flex-initial">
                <label className="block text-[10px] sm:text-[11px] font-bold text-slate-600 mb-0.5 sm:mb-1 leading-4">
                  Measurement Value
                </label>
                <input
                  ref={primaryInputRef}
                  type="number"
                  step="any"
                  min="0"
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder="e.g. 19.66"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-mono focus:border-slate-800 focus:outline-none"
                />
              </div>
            )}

            {calcType === 'quantity_rate' && (
              <div className="flex-1 min-w-[96px] sm:min-w-[120px] @2xl:w-36 @2xl:flex-initial">
                <label className="block text-[10px] sm:text-[11px] font-bold text-slate-600 mb-0.5 sm:mb-1 leading-4">
                  Count (No.)
                </label>
                <input
                  ref={primaryInputRef}
                  type="number"
                  step="any"
                  min="0"
                  value={nag}
                  onChange={(e) => setNag(e.target.value)}
                  placeholder="e.g. 10"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-mono focus:border-slate-800 focus:outline-none"
                />
              </div>
            )}

            {calcType === 'manual_amount' && (
              <div className="flex-1 min-w-[110px] sm:min-w-[140px] @2xl:w-44 @2xl:flex-initial">
                <label className="block text-[10px] sm:text-[11px] font-bold text-slate-600 mb-0.5 sm:mb-1 leading-4">
                  Amount (₹)
                </label>
                <input
                  ref={primaryInputRef}
                  type="number"
                  step="any"
                  min="0"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-mono focus:border-slate-800 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Live Total Preview + Action Buttons Group */}
          <div className="contents sm:flex sm:flex-wrap @sm:flex-nowrap sm:items-start sm:justify-between sm:gap-2.5 sm:flex-1 sm:min-w-[min(100%,265px)]">
            <div className="flex items-start gap-1.5 sm:gap-2 flex-1 min-w-[96px] sm:min-w-[120px] @2xl:flex-initial">
              <span className="mt-4 sm:mt-5 inline-flex h-[34px] sm:h-[38px] items-center text-slate-400 font-bold text-sm sm:text-base shrink-0">
                =
              </span>
              <div className="flex-1 min-w-[80px] sm:min-w-[100px]">
                <span className="block text-[10px] sm:text-[11px] font-bold text-slate-600 mb-0.5 sm:mb-1 leading-4">
                  Total
                </span>
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-2 sm:px-3 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[38px] flex items-center whitespace-nowrap overflow-hidden">
                  {liveResult !== null ? (
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 font-mono truncate">
                      {calcType === 'manual_amount'
                        ? formatINR(liveResult)
                        : `${formatQty(liveResult)} ${group.unitLabelSnapshot || 'ft'}`}
                      {calcType !== 'manual_amount' && liveAmount !== null && (
                        <span className="ml-1 sm:ml-1.5 text-[11px] sm:text-xs font-sans font-semibold text-slate-500">
                          ({formatINR(liveAmount)})
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Result</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto sm:mt-5 shrink-0">
              <button
                type="submit"
                data-sound="add"
                disabled={submitting}
                className="sm:flex-initial justify-center rounded-lg border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 disabled:opacity-60 shadow-xs whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
              <button
                type="button"
                data-sound="deduct"
                disabled={submitting}
                onClick={() => submitRow(true)}
                className="sm:flex-initial justify-center rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-600 hover:text-white px-3 py-2 text-xs sm:text-sm font-bold text-rose-700 flex items-center gap-1.5 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <MinusCircle className="h-4 w-4" />
                Deduct
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function MeasurementRegister({
  summary,
  isProjectHierarchy = false,
  activeRoom,
  activeUnit,
  activeWindow,
  onSelectUnit,
  onSelectWindow,
  onAddRoom,
  onSummaryUpdated,
}) {
  const { categories, refreshCategories } = useApp();
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [tableScope, setTableScope] = useState('unit_all'); // 'unit_all' | 'selected_cat' | 'flat_all' | 'room_all'

  const [editingRow, setEditingRow] = useState(null); // { groupId, calcType, row }
  const [editDraft, setEditDraft] = useState({});

  const [addUnitOpen, setAddUnitOpen] = useState(false);
  const [addParentUnitId, setAddParentUnitId] = useState(null);
  const [unitName, setUnitName] = useState('');
  const [renameUnit, setRenameUnit] = useState(null);
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState(null);

  const [addCatOpen, setAddCatOpen] = useState(false);
  const [newCustomCatOpen, setNewCustomCatOpen] = useState(false);
  const [customCatForm, setCustomCatForm] = useState({
    name: '',
    calculationType: 'feet_inches_nag',
    defaultRate: '',
    unitLabel: 'ft',
  });

  const measurementTarget = isProjectHierarchy ? activeWindow : activeUnit;
  const unitGroups = measurementTarget?.groups || [];

  useEffect(() => {
    if (unitGroups.length > 0 && !unitGroups.some((g) => g._id === selectedGroupId)) {
      setSelectedGroupId(unitGroups[0]._id);
    } else if (unitGroups.length === 0) {
      setSelectedGroupId('');
    }
  }, [measurementTarget?._id, unitGroups.length]);

  useEffect(() => {
    if (!isProjectHierarchy && tableScope === 'flat_all') {
      setTableScope('unit_all');
    }
  }, [isProjectHierarchy, tableScope]);

  const activeGroup = unitGroups.find((g) => g._id === selectedGroupId) || unitGroups[0] || null;

  // Build unified ledger rows for the table below
  const ledgerRows = useMemo(() => {
    const colorIdxByName = new Map();
    unitGroups.forEach((g, idx) => colorIdxByName.set(g.categoryNameSnapshot, idx));

    const collectFromGroups = (groups, unitLabel = '') => {
      const list = [];
      for (const g of groups) {
        if (!colorIdxByName.has(g.categoryNameSnapshot)) {
          colorIdxByName.set(g.categoryNameSnapshot, colorIdxByName.size);
        }
        const badgeClass =
          BADGE_COLORS[colorIdxByName.get(g.categoryNameSnapshot) % BADGE_COLORS.length];

        for (const r of g.rows || []) {
          list.push({
            ...r,
            groupId: g._id,
            categoryName: g.categoryNameSnapshot,
            calcType: g.calculationTypeSnapshot,
            unitLabel: g.unitLabelSnapshot || 'ft',
            unitName: unitLabel,
            badgeClass,
          });
        }
      }
      return list;
    };

    if (tableScope === 'selected_cat' && activeGroup) {
      return collectFromGroups([activeGroup], measurementTarget?.name || '');
    }
    if (tableScope === 'flat_all' && isProjectHierarchy && activeUnit) {
      return (activeUnit.windows || []).flatMap((w) => collectFromGroups(w.groups || [], w.name));
    }
    if (tableScope === 'room_all' && activeRoom) {
      if (isProjectHierarchy) {
        return (activeRoom.units || []).flatMap((u) => [
          ...collectFromGroups(u.groups || [], u.name),
          ...(u.windows || []).flatMap((w) => collectFromGroups(w.groups || [], `${u.name} › ${w.name}`)),
        ]);
      }
      return (activeRoom.units || []).flatMap((u) => collectFromGroups(u.groups || [], u.name));
    }
    return collectFromGroups(unitGroups, measurementTarget?.name || '');
  }, [
    tableScope,
    activeGroup,
    activeRoom,
    activeUnit,
    measurementTarget,
    unitGroups,
    isProjectHierarchy,
  ]);

  async function deleteRow(groupId, rowId) {
    const res = await apiRequest(`/measurement-groups/${groupId}/rows/${rowId}`, {
      method: 'DELETE',
    });
    onSummaryUpdated(res.summary);
  }

  function startEditRow(row) {
    setEditingRow(row);
    setEditDraft({
      label: row.label || '',
      lengthInput: row.lengthInput || '',
      widthInput: row.widthInput || '1',
      nag: row.nag ?? 1,
      manualValue: row.manualValue ?? '',
      manualAmount: row.manualAmount ?? '',
      isDeduction: Boolean(row.isDeduction),
      note: row.note || '',
    });
  }

  async function saveEditRow(groupId, rowId) {
    const res = await apiRequest(`/measurement-groups/${groupId}/rows/${rowId}`, {
      method: 'PATCH',
      body: editDraft,
    });
    setEditingRow(null);
    onSummaryUpdated(res.summary);
  }

  function openAddUnitModal(parentId = null) {
    setAddParentUnitId(parentId);
    if (parentId || !isProjectHierarchy) {
      const existingCount = parentId
        ? activeUnit?.windows?.length || 0
        : activeRoom?.units?.length || 0;
      setUnitName(`Window ${existingCount + 1}`);
    } else {
      setUnitName(`Flat ${(activeRoom?.units?.length || 0) + 1}`);
    }
    setAddUnitOpen(true);
  }

  async function handleAddUnit(e) {
    e.preventDefault();
    if (!activeRoom || !unitName.trim()) return;
    const body = { name: unitName.trim() };
    if (addParentUnitId) body.parentUnitId = addParentUnitId;

    const res = await apiRequest(`/rooms/${activeRoom._id}/units`, {
      method: 'POST',
      body,
    });
    setAddUnitOpen(false);
    setUnitName('');
    setAddParentUnitId(null);
    onSummaryUpdated(res.summary);
    if (addParentUnitId) {
      onSelectWindow?.(res.unit._id);
    } else {
      onSelectUnit(res.unit._id);
    }
  }

  async function handleRenameUnit(e) {
    e.preventDefault();
    const res = await apiRequest(`/units/${renameUnit._id}`, {
      method: 'PATCH',
      body: { name: renameUnit.name },
    });
    setRenameUnit(null);
    onSummaryUpdated(res.summary);
  }

  async function handleDeleteUnit() {
    if (!confirmDeleteUnit) return;
    const res = await apiRequest(`/units/${confirmDeleteUnit._id}`, { method: 'DELETE' });
    setConfirmDeleteUnit(null);
    onSummaryUpdated(res.summary);
  }

  async function handleAttachCategory(categoryId) {
    if (!measurementTarget) return;
    const res = await apiRequest(`/units/${measurementTarget._id}/measurement-groups`, {
      method: 'POST',
      body: { categoryId },
    });
    setAddCatOpen(false);
    onSummaryUpdated(res.summary);
    setSelectedGroupId(res.group._id);
  }

  async function handleCreateAndAttachCustomCategory(e) {
    e.preventDefault();
    if (!measurementTarget || !customCatForm.name.trim()) return;
    const createdCat = await apiRequest('/categories', {
      method: 'POST',
      body: {
        name: customCatForm.name.trim(),
        calculationType: customCatForm.calculationType,
        defaultRate: Number(customCatForm.defaultRate) || 0,
        unitLabel: customCatForm.unitLabel || 'ft',
      },
    });
    await refreshCategories();
    const res = await apiRequest(`/units/${measurementTarget._id}/measurement-groups`, {
      method: 'POST',
      body: {
        categoryId: createdCat._id,
        rate: Number(customCatForm.defaultRate) || 0,
      },
    });
    setNewCustomCatOpen(false);
    setAddCatOpen(false);
    setCustomCatForm({ name: '', calculationType: 'feet_inches_nag', defaultRate: '', unitLabel: 'ft' });
    onSummaryUpdated(res.summary);
    setSelectedGroupId(res.group._id);
  }

  const topUnitLabel = isProjectHierarchy ? 'Flat / Room' : 'Window / Wall';

  if (!activeRoom) {
    const emptySidebarLabel = isProjectHierarchy ? 'Floor / Area' : 'Flat / Room';
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-10 text-center gap-3">
        <p className="text-sm text-slate-500">
          No {emptySidebarLabel} added yet. Click <span className="font-semibold text-slate-700">+</span> to create your first {emptySidebarLabel}.
        </p>
        {onAddRoom && (
          <button
            type="button"
            onClick={onAddRoom}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold shadow-xs"
          >
            <Plus className="h-4 w-4" /> Add {emptySidebarLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Top Bar: Units Selector + Filter */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5">
          {(activeRoom.units || []).map((unit) => {
            const isSel = activeUnit?._id === unit._id;
            return (
              <button
                key={unit._id}
                type="button"
                data-sound="tab"
                onClick={() => onSelectUnit(unit._id)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  isSel
                    ? 'bg-[#262930] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{unit.name}</span>
                <span className={isSel ? 'text-emerald-400' : 'text-slate-500'}>
                  {formatINR(unit.unitTotal)}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            data-sound="add"
            onClick={() => openAddUnitModal(null)}
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg border border-dashed border-red-400 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add {topUnitLabel}
          </button>
        </div>

        {activeUnit && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-sound="edit"
              onClick={() =>
                setRenameUnit({
                  _id: activeUnit._id,
                  name: activeUnit.name,
                  label: topUnitLabel,
                })
              }
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
              title={`Rename active ${topUnitLabel.toLowerCase()}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-sound="delete"
              onClick={() => setConfirmDeleteUnit({ ...activeUnit, label: topUnitLabel })}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              title={`Delete active ${topUnitLabel.toLowerCase()}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Layer 3 Bar (Only in Project mode): Windows / Areas inside Active Flat / Room */}
      {isProjectHierarchy && activeUnit && (
        <div className="bg-slate-50 border-b border-slate-200 px-3 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5">
            {(activeUnit.windows || []).map((win) => {
              const isWinSel = activeWindow?._id === win._id;
              return (
                <button
                  key={win._id}
                  type="button"
                  data-sound="tab"
                  onClick={() => onSelectWindow?.(win._id)}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition-colors flex items-center gap-1.5 ${
                    isWinSel
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{win.name}</span>
                  <span className={isWinSel ? 'text-emerald-100' : 'text-slate-500'}>
                    {formatINR(win.unitTotal)}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              data-sound="add"
              onClick={() => openAddUnitModal(activeUnit._id)}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg border border-dashed border-emerald-500 bg-white px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Window / Wall
            </button>
          </div>

          {activeWindow && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-sound="edit"
                onClick={() =>
                  setRenameUnit({
                    _id: activeWindow._id,
                    name: activeWindow.name,
                    label: 'Window / Wall',
                  })
                }
                className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-100"
                title="Rename active window / wall"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                data-sound="delete"
                onClick={() => setConfirmDeleteUnit({ ...activeWindow, label: 'Window / Wall' })}
                className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                title="Delete active window / wall"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Scrollable Center Body */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4">
        {!activeUnit ? (
          <div className="rounded-xl bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No {topUnitLabel.toLowerCase()} added to <strong>{activeRoom.name}</strong> yet. Click{' '}
              <strong>+ Add {topUnitLabel}</strong> to{' '}
              {isProjectHierarchy
                ? 'add a Flat, Office, or Room.'
                : 'add a Window, Balcony, Door Frame, or Spot.'}
            </p>
            <button
              type="button"
              data-sound="add"
              onClick={() => openAddUnitModal(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-bold shadow-xs"
            >
              <Plus className="h-4 w-4" /> Add {topUnitLabel}
            </button>
          </div>
        ) : isProjectHierarchy && !activeWindow ? (
          <div className="rounded-xl bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No window / wall added to <strong>{activeUnit.name}</strong> yet. Click{' '}
              <strong>+ Add Window / Wall</strong> to add a Window, Wall, Kitchen, or Bath.
            </p>
            <button
              type="button"
              data-sound="add"
              onClick={() => openAddUnitModal(activeUnit._id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold shadow-xs"
            >
              <Plus className="h-4 w-4" /> Add Window / Wall
            </button>
          </div>
        ) : (
          <>
            {/* Unified Category Tabs + Equation Entry Card */}
            {activeGroup ? (
              <ActiveEntryBar
                group={activeGroup}
                unitGroups={unitGroups}
                selectedGroupId={activeGroup._id}
                onSelectGroup={setSelectedGroupId}
                onOpenAddCategory={() => setAddCatOpen(true)}
                calculationMode={summary.project.calculationMode}
                onUpdated={onSummaryUpdated}
              />
            ) : (
              <div className="rounded-xl bg-white border border-slate-200 p-6 flex items-center justify-between">
                <span className="text-sm text-slate-500">
                  No categories added to this window / wall yet.
                </span>
                <button
                  type="button"
                  onClick={() => setAddCatOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  <Layers className="h-4 w-4" /> + Add Category
                </button>
              </div>
            )}

            {/* 3. Unified Ledger Table showing all measurements added */}
            <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-xs uppercase tracking-wide text-slate-700">
                    {tableScope === 'room_all'
                      ? `${activeRoom.name} — All Entries`
                      : tableScope === 'flat_all'
                      ? `${activeUnit.name} — All Windows / Walls`
                      : `${measurementTarget?.name || ''} — Added Measurements`}
                  </h4>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    {ledgerRows.length} rows
                  </span>
                </div>

                <div className="no-scrollbar flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 text-[11px] font-semibold overflow-x-auto max-w-full">
                  <button
                    type="button"
                    data-sound="tab"
                    onClick={() => setTableScope('unit_all')}
                    className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 ${
                      tableScope === 'unit_all'
                        ? 'bg-[#262930] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    All in {measurementTarget?.name || ''}
                  </button>
                  {activeGroup && (
                    <button
                      type="button"
                      data-sound="tab"
                      onClick={() => setTableScope('selected_cat')}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 ${
                        tableScope === 'selected_cat'
                          ? 'bg-[#262930] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Only {activeGroup.categoryNameSnapshot}
                    </button>
                  )}
                  {isProjectHierarchy && (activeUnit.windows || []).length > 1 && (
                    <button
                      type="button"
                      data-sound="tab"
                      onClick={() => setTableScope('flat_all')}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 ${
                        tableScope === 'flat_all'
                          ? 'bg-[#262930] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      All {activeUnit.name}
                    </button>
                  )}
                  {(activeRoom.units || []).length > 1 && (
                    <button
                      type="button"
                      data-sound="tab"
                      onClick={() => setTableScope('room_all')}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 ${
                        tableScope === 'room_all'
                          ? 'bg-[#262930] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {isProjectHierarchy ? 'Whole Floor' : 'Whole Flat / Room'}
                    </button>
                  )}
                </div>
              </div>

              {ledgerRows.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No measurements added yet. Pick a category card above, enter Length &amp; Nag, and click <strong>Add</strong>.
                </div>
              ) : (
                <>
                  {/* Mobile Ledger Cards (< sm) */}
                  <div className="sm:hidden divide-y divide-slate-100">
                    {ledgerRows.map((row, idx) => {
                      const isEditing = editingRow?._id === row._id;
                      if (isEditing) {
                        return (
                          <div key={row._id} className="p-3 bg-amber-50/70 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-800">
                                #{idx + 1} · {row.categoryName}
                              </span>
                              <label className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                                <input
                                  type="checkbox"
                                  checked={editDraft.isDeduction}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, isDeduction: e.target.checked })
                                  }
                                />
                                Deduct
                              </label>
                            </div>
                            <div className="flex flex-wrap gap-2 items-center">
                              {(row.calcType === 'feet_inches_nag' || row.calcType === 'length_width') &&
                              (row.lengthInput || editDraft.lengthInput) ? (
                                <>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={editDraft.lengthInput}
                                    onChange={(e) =>
                                      setEditDraft({ ...editDraft, lengthInput: e.target.value })
                                    }
                                    className="flex-1 min-w-[70px] rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                    placeholder="Len"
                                  />
                                  {row.calcType === 'length_width' && (
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={editDraft.widthInput}
                                      onChange={(e) =>
                                        setEditDraft({ ...editDraft, widthInput: e.target.value })
                                      }
                                      className="flex-1 min-w-[70px] rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                      placeholder="Wid"
                                    />
                                  )}
                                  <input
                                    type="number"
                                    step="any"
                                    value={editDraft.nag}
                                    onChange={(e) => setEditDraft({ ...editDraft, nag: e.target.value })}
                                    className="w-20 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                    placeholder="Nag"
                                  />
                                </>
                              ) : row.calcType === 'quantity_rate' ? (
                                <input
                                  type="number"
                                  step="any"
                                  value={editDraft.nag}
                                  onChange={(e) => setEditDraft({ ...editDraft, nag: e.target.value })}
                                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                />
                              ) : (
                                <input
                                  type="number"
                                  step="any"
                                  value={
                                    row.calcType === 'manual_amount'
                                      ? editDraft.manualAmount
                                      : editDraft.manualValue
                                  }
                                  onChange={(e) =>
                                    setEditDraft({
                                      ...editDraft,
                                      [row.calcType === 'manual_amount' ? 'manualAmount' : 'manualValue']:
                                        e.target.value,
                                    })
                                  }
                                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                />
                              )}
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingRow(null)}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEditRow(row.groupId, row._id)}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        );
                      }

                      let expr = '';
                      if (row.calcType === 'feet_inches_nag') {
                        expr = row.lengthInput
                          ? `${row.lengthInput}${
                              row.widthInput && row.widthInput !== '1' ? ` × ${row.widthInput}` : ''
                            } × ${row.nag} no`
                          : `${row.manualValue} (direct)`;
                      } else if (row.calcType === 'length_width') {
                        expr = row.lengthInput
                          ? `${row.lengthInput} × ${row.widthInput}${
                              Number(row.nag) !== 1 ? ` × ${row.nag} no` : ''
                            }`
                          : `${row.manualValue} (direct)`;
                      } else if (row.calcType === 'quantity_rate') {
                        expr = `${row.nag} no`;
                      } else if (row.calcType === 'manual_measurement') {
                        expr = `${row.manualValue}`;
                      } else {
                        expr = 'Lump-sum';
                      }

                      return (
                        <div
                          key={row._id}
                          className={`p-3 flex items-center justify-between gap-2 text-xs ${
                            row.isDeduction ? 'bg-rose-50/70' : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-mono text-slate-400">#{idx + 1}</span>
                              <button
                                type="button"
                                onClick={() => setSelectedGroupId(row.groupId)}
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${row.badgeClass}`}
                              >
                                {row.categoryName}
                              </button>
                              {row.isDeduction && (
                                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                  DEDUCT
                                </span>
                              )}
                              {(tableScope === 'room_all' || tableScope === 'flat_all') && (
                                <span className="text-[11px] text-slate-500 font-medium">
                                  · {row.unitName}
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-slate-700">{expr}</div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <div
                                className={`font-mono font-bold ${
                                  row.isDeduction ? 'text-rose-700' : 'text-slate-900'
                                }`}
                              >
                                {row.calcType === 'manual_amount'
                                  ? '-'
                                  : `${formatQty(row.computedQuantity)} ${row.unitLabel}`}
                              </div>
                              <div className="font-bold text-slate-800">{formatINR(row.computedAmount)}</div>
                            </div>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                data-sound="edit"
                                onClick={() => startEditRow(row)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                title="Edit row"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                data-sound="delete"
                                onClick={() => deleteRow(row.groupId, row._id)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                title="Delete row"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Ledger Table (sm+) */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-xs text-left">
                    <thead className="bg-white text-slate-500 border-b border-slate-100 uppercase">
                      <tr>
                        <th className="px-4 py-2 w-8">#</th>
                        <th className="px-3 py-2">Category</th>
                        {(tableScope === 'room_all' || tableScope === 'flat_all') && (
                          <th className="px-3 py-2">
                            {tableScope === 'flat_all' || !isProjectHierarchy ? 'Window / Wall' : 'Flat / Room'}
                          </th>
                        )}
                        <th className="px-3 py-2">Measurement</th>
                        <th className="px-3 py-2 text-right">Result</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-4 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledgerRows.map((row, idx) => {
                        const isEditing = editingRow?._id === row._id;
                        if (isEditing) {
                          return (
                            <tr key={row._id} className="bg-amber-50/50">
                              <td className="px-4 py-2 text-slate-400">{idx + 1}</td>
                              <td className="px-3 py-2 font-bold text-slate-700">{row.categoryName}</td>
                              {(tableScope === 'room_all' || tableScope === 'flat_all') && (
                                <td className="px-3 py-2 text-slate-500">{row.unitName}</td>
                              )}
                              <td className="px-3 py-2 flex flex-wrap gap-1.5 items-center">
                                {(row.calcType === 'feet_inches_nag' || row.calcType === 'length_width') &&
                                (row.lengthInput || editDraft.lengthInput) ? (
                                  <>
                                    <input
                                      type="text"
                                      value={editDraft.lengthInput}
                                      onChange={(e) =>
                                        setEditDraft({ ...editDraft, lengthInput: e.target.value })
                                      }
                                      className="w-16 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                                    />
                                    {row.calcType === 'length_width' && (
                                      <input
                                        type="text"
                                        value={editDraft.widthInput}
                                        onChange={(e) =>
                                          setEditDraft({ ...editDraft, widthInput: e.target.value })
                                        }
                                        className="w-16 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                                      />
                                    )}
                                    <input
                                      type="number"
                                      step="any"
                                      value={editDraft.nag}
                                      onChange={(e) => setEditDraft({ ...editDraft, nag: e.target.value })}
                                      className="w-14 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                                    />
                                  </>
                                ) : row.calcType === 'quantity_rate' ? (
                                  <input
                                    type="number"
                                    step="any"
                                    value={editDraft.nag}
                                    onChange={(e) => setEditDraft({ ...editDraft, nag: e.target.value })}
                                    className="w-20 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                                  />
                                ) : (
                                  <input
                                    type="number"
                                    step="any"
                                    value={
                                      row.calcType === 'manual_amount'
                                        ? editDraft.manualAmount
                                        : editDraft.manualValue
                                    }
                                    onChange={(e) =>
                                      setEditDraft({
                                        ...editDraft,
                                        [row.calcType === 'manual_amount' ? 'manualAmount' : 'manualValue']:
                                          e.target.value,
                                      })
                                    }
                                    className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                                  />
                                )}
                                <label className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                                  <input
                                    type="checkbox"
                                    checked={editDraft.isDeduction}
                                    onChange={(e) =>
                                      setEditDraft({ ...editDraft, isDeduction: e.target.checked })
                                    }
                                  />
                                  Deduct
                                </label>
                              </td>
                              <td colSpan={2} className="px-3 py-2 text-xs text-slate-400">
                                Editing...
                              </td>
                              <td className="px-4 py-2 text-right space-x-1">
                                <button
                                  type="button"
                                  onClick={() => saveEditRow(row.groupId, row._id)}
                                  className="rounded bg-emerald-600 px-2 py-1 text-white font-semibold"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingRow(null)}
                                  className="rounded bg-slate-200 px-2 py-1 text-slate-700"
                                >
                                  Cancel
                                </button>
                              </td>
                            </tr>
                          );
                        }

                        let expr = '';
                        if (row.calcType === 'feet_inches_nag') {
                          expr = row.lengthInput
                            ? `${row.lengthInput}${
                                row.widthInput && row.widthInput !== '1' ? ` × ${row.widthInput}` : ''
                              } × ${row.nag} no`
                            : `${row.manualValue} (direct)`;
                        } else if (row.calcType === 'length_width') {
                          expr = row.lengthInput
                            ? `${row.lengthInput} × ${row.widthInput}${
                                Number(row.nag) !== 1 ? ` × ${row.nag} no` : ''
                              }`
                            : `${row.manualValue} (direct)`;
                        } else if (row.calcType === 'quantity_rate') {
                          expr = `${row.nag} no`;
                        } else if (row.calcType === 'manual_measurement') {
                          expr = `${row.manualValue}`;
                        } else {
                          expr = 'Lump-sum';
                        }

                        return (
                          <tr
                            key={row._id}
                            className={row.isDeduction ? 'bg-rose-50/70' : 'hover:bg-slate-50'}
                          >
                            <td className="px-4 py-2 text-slate-400">{idx + 1}</td>
                            <td className="px-3 py-2">
                              <button
                                type="button"
                                onClick={() => setSelectedGroupId(row.groupId)}
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${row.badgeClass}`}
                              >
                                {row.categoryName}
                              </button>
                              {row.isDeduction && (
                                <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                  DEDUCT
                                </span>
                              )}
                            </td>
                            {(tableScope === 'room_all' || tableScope === 'flat_all') && (
                              <td className="px-3 py-2 text-slate-600 font-medium">{row.unitName}</td>
                            )}
                            <td className="px-3 py-2 font-mono text-slate-700">{expr}</td>
                            <td
                              className={`px-3 py-2 text-right font-mono font-bold ${
                                row.isDeduction ? 'text-rose-700' : 'text-slate-900'
                              }`}
                            >
                              {row.calcType === 'manual_amount'
                                ? '-'
                                : `${formatQty(row.computedQuantity)} ${row.unitLabel}`}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-slate-800">
                              {formatINR(row.computedAmount)}
                            </td>
                            <td className="px-4 py-2 text-right space-x-1 whitespace-nowrap">
                              <button
                                type="button"
                                data-sound="edit"
                                onClick={() => startEditRow(row)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                                title="Edit row"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                data-sound="delete"
                                onClick={() => deleteRow(row.groupId, row._id)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Delete row"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Add Flat / Room or Window Modal */}
      <Modal
        open={addUnitOpen}
        onClose={() => {
          setAddUnitOpen(false);
          setAddParentUnitId(null);
        }}
        title={
          addParentUnitId
            ? `Add Window / Wall to "${activeUnit?.name || ''}"`
            : `Add ${topUnitLabel} to "${activeRoom.name}"`
        }
      >
        <form onSubmit={handleAddUnit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {addParentUnitId || !isProjectHierarchy ? 'Window / Wall Name' : 'Flat / Room Name'}
            </label>
            <input
              type="text"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder={
                addParentUnitId || !isProjectHierarchy
                  ? 'e.g. Window 1, Wall 1, Balcony, Kitchen Wall'
                  : 'e.g. Flat 101, Office 618, Hall, Kitchen'
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setAddUnitOpen(false);
                setAddParentUnitId(null);
              }}
              className="rounded-lg border px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">
              Add {addParentUnitId ? 'Window / Wall' : topUnitLabel}
            </button>
          </div>
        </form>
      </Modal>

      {/* Rename Flat / Room or Window Modal */}
      <Modal
        open={Boolean(renameUnit)}
        onClose={() => setRenameUnit(null)}
        title={`Rename ${renameUnit?.label || 'Flat / Room'}`}
      >
        {renameUnit && (
          <form onSubmit={handleRenameUnit} className="space-y-3">
            <input
              type="text"
              value={renameUnit.name}
              onChange={(e) => setRenameUnit({ ...renameUnit, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameUnit(null)} className="rounded-lg border px-4 py-2 text-sm">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">
                Save
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add Category Modal */}
      <Modal
        open={addCatOpen}
        onClose={() => {
          setAddCatOpen(false);
          setNewCustomCatOpen(false);
        }}
        title={`Add Category to "${measurementTarget?.name || ''}"`}
        maxWidth="max-w-xl"
      >
        {!newCustomCatOpen ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto">
              {categories
                .filter((c) => c.isActive)
                .map((cat) => {
                  const alreadyInUnit = unitGroups.some((g) => g.categoryId === cat._id);
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      disabled={alreadyInUnit}
                      onClick={() => handleAttachCategory(cat._id)}
                      className={`text-left rounded-xl border p-3 transition-colors ${
                        alreadyInUnit
                          ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                          : 'bg-white border-slate-200 hover:border-red-500 hover:bg-red-50/30'
                      }`}
                    >
                      <div className="font-bold text-sm text-slate-900">{cat.name}</div>
                      <div className="text-xs text-slate-500">
                        {formatINR(cat.defaultRate)} / {cat.unitLabel} •{' '}
                        {alreadyInUnit ? 'Added' : cat.calculationType.replace(/_/g, ' ')}
                      </div>
                    </button>
                  );
                })}
            </div>
            <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
              <span className="text-xs text-slate-500">Need a custom tile size or work type?</span>
              <button
                type="button"
                onClick={() => setNewCustomCatOpen(true)}
                className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                + Create Custom Category
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateAndAttachCustomCategory} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Category Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={customCatForm.name}
                onChange={(e) => setCustomCatForm({ ...customCatForm, name: e.target.value })}
                placeholder="e.g. Machine Patti, Wall (24x48)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                required
                autoFocus
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Calculation Formula
                </label>
                <select
                  value={customCatForm.calculationType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    const autoUnit =
                      nextType === 'length_width'
                        ? 'sq.ft'
                        : nextType === 'quantity_rate'
                        ? 'no'
                        : 'ft';
                    setCustomCatForm({
                      ...customCatForm,
                      calculationType: nextType,
                      unitLabel: autoUnit,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-red-500 focus:outline-none"
                >
                  <option value="feet_inches_nag">Feet-Inches × Nag</option>
                  <option value="length_width">Length × Width</option>
                  <option value="quantity_rate">Quantity × Rate</option>
                  <option value="manual_measurement">Manual Value</option>
                  <option value="manual_amount">Manual Amount</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Price / Rate (₹) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={customCatForm.defaultRate}
                  onChange={(e) => setCustomCatForm({ ...customCatForm, defaultRate: e.target.value })}
                  placeholder="e.g. 60"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Unit</label>
                <input
                  type="text"
                  value={customCatForm.unitLabel}
                  onChange={(e) => setCustomCatForm({ ...customCatForm, unitLabel: e.target.value })}
                  placeholder="ft / sq.ft / no"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNewCustomCatOpen(false)}
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
              >
                Back
              </button>
              <button type="submit" className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white">
                Create & Add
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDeleteUnit)}
        onClose={() => setConfirmDeleteUnit(null)}
        onConfirm={handleDeleteUnit}
        title={`Delete ${confirmDeleteUnit?.label || 'Flat / Room'}`}
        message={`Delete "${confirmDeleteUnit?.name}" and all ${
          confirmDeleteUnit?.label === 'Flat / Room' && isProjectHierarchy
            ? 'windows and measurements'
            : 'measurements'
        } inside it?`}
      />
    </div>
  );
}
