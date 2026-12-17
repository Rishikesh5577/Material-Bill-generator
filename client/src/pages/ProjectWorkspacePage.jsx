import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, Copy, ArrowLeft, Calculator, Receipt, ChevronRight } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useApp } from '../context/AppContext.jsx';
import { formatINR } from '../utils/formatters.js';
import MeasurementRegister from '../components/MeasurementRegister.jsx';
import RightBillPanel from '../components/RightBillPanel.jsx';
import ProjectInvoices from '../components/ProjectInvoices.jsx';
import ProjectSettingsTab from '../components/ProjectSettingsTab.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';

const FLOOR_LEVEL_PRESETS = [
  'Ground Floor',
  'First Floor',
  'Second Floor',
  'Third Floor',
  'Fourth Floor',
  'Penthouse / Terrace',
  'Parking / Lobby',
];

const FLAT_ROOM_PRESETS = [
  'Hall',
  'Kitchen',
  'Master Bedroom',
  'Kids Room',
  'Wash Area',
  'Common Bathroom',
  'Flat 101',
];

export default function ProjectWorkspacePage() {
  const { id } = useParams();
  const { rightPanelOpen } = useApp();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [selectedWindowId, setSelectedWindowId] = useState('');
  const [centerMode, setCenterMode] = useState('register'); // 'register' | 'invoices' | 'rates'
  const [mobileTab, setMobileTab] = useState('measure'); // 'measure' | 'bill'

  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [renameRoom, setRenameRoom] = useState(null);
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState(null);

  async function loadSummary() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/projects/${id}/summary`);
      setSummary(data);
      const firstRoom = data.rooms?.[0];
      const firstUnit = firstRoom?.units?.[0];
      setSelectedRoomId(firstRoom?._id || '');
      setSelectedUnitId(firstUnit?._id || '');
      setSelectedWindowId(firstUnit?.windows?.[0]?._id || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSummary();
    setCenterMode('register');
    setMobileTab('measure');
  }, [id]);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading billing terminal...</div>;
  }
  if (error || !summary) {
    return (
      <div className="m-6 rounded-xl bg-rose-50 border border-rose-200 p-6 text-sm text-rose-700">
        {error || 'Project not found.'}
      </div>
    );
  }

  const isProjectHierarchy = summary.project?.hierarchyMode === 'project';
  const sidebarLabel = isProjectHierarchy ? 'Floor / Area' : 'Flat / Room';
  const sidebarPlural = isProjectHierarchy ? 'Floors / Areas' : 'Flats / Rooms';
  const sidebarPresets = isProjectHierarchy ? FLOOR_LEVEL_PRESETS : FLAT_ROOM_PRESETS;
  const rooms = summary.rooms || [];
  const activeRoom = rooms.find((r) => r._id === selectedRoomId) || rooms[0] || null;
  const activeUnit =
    (activeRoom?.units || []).find((u) => u._id === selectedUnitId) ||
    activeRoom?.units?.[0] ||
    null;
  const activeWindow = isProjectHierarchy
    ? (activeUnit?.windows || []).find((w) => w._id === selectedWindowId) ||
      activeUnit?.windows?.[0] ||
      null
    : null;

  function handleSelectRoom(room) {
    const firstUnit = room.units?.[0];
    setSelectedRoomId(room._id);
    setSelectedUnitId(firstUnit?._id || '');
    setSelectedWindowId(firstUnit?.windows?.[0]?._id || '');
    setCenterMode('register');
  }

  function handleSelectUnit(unitId) {
    setSelectedUnitId(unitId);
    const nextUnit = (activeRoom?.units || []).find((u) => u._id === unitId);
    setSelectedWindowId(nextUnit?.windows?.[0]?._id || '');
  }

  async function handleAddRoom(e) {
    e.preventDefault();
    if (!roomName.trim()) return;
    const res = await apiRequest(`/projects/${summary.project._id}/rooms`, {
      method: 'POST',
      body: { name: roomName.trim() },
    });
    setRoomName('');
    setAddRoomOpen(false);
    setSummary(res.summary);
    const createdRoom = res.summary.rooms.find((r) => r._id === res.room._id);
    if (createdRoom) handleSelectRoom(createdRoom);
  }

  async function handleRenameRoom(e) {
    e.preventDefault();
    const res = await apiRequest(`/rooms/${renameRoom._id}`, {
      method: 'PATCH',
      body: { name: renameRoom.name },
    });
    setRenameRoom(null);
    setSummary(res.summary);
  }

  async function handleDuplicateRoom(room) {
    const res = await apiRequest(`/rooms/${room._id}/duplicate`, {
      method: 'POST',
      body: { name: `${room.name} (Copy)` },
    });
    setSummary(res.summary);
  }

  async function handleDeleteRoom() {
    if (!confirmDeleteRoom) return;
    const res = await apiRequest(`/rooms/${confirmDeleteRoom._id}`, { method: 'DELETE' });
    setConfirmDeleteRoom(null);
    setSummary(res.summary);
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
      {/* Mobile Workspace Switcher (Measure vs Live Bill) */}
      <div className="lg:hidden grid grid-cols-2 bg-[#262930] text-white text-xs font-bold shrink-0 border-b border-slate-700">
        <button
          type="button"
          data-sound="tab"
          onClick={() => setMobileTab('measure')}
          className={`py-2.5 px-3 flex items-center justify-center gap-1.5 border-r border-slate-700 transition-colors ${
            mobileTab === 'measure' ? 'bg-emerald-600 text-white' : 'text-slate-300'
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          <span>{centerMode === 'register' ? 'Measure' : centerMode === 'rates' ? 'Rates & Settings' : 'Saved Bills'}</span>
        </button>
        <button
          type="button"
          data-sound="tab"
          onClick={() => setMobileTab('bill')}
          className={`py-2.5 px-3 flex items-center justify-center gap-1.5 transition-colors ${
            mobileTab === 'bill' ? 'bg-red-600 text-white' : 'text-slate-300'
          }`}
        >
          <Receipt className="h-3.5 w-3.5" />
          <span>Bill • {formatINR(summary.totals?.netPayable || 0)}</span>
        </button>
      </div>

      {/* Column 1: Dark Rooms Sidebar (KalasPOS left dark category panel) */}
      <aside
        className={`${
          mobileTab === 'measure' && centerMode === 'register' ? 'flex' : 'hidden'
        } lg:flex w-full lg:w-56 shrink-0 bg-[#22252A] text-slate-200 flex-col border-b lg:border-b-0 lg:border-r border-slate-800`}
      >
        <div className="px-3.5 py-2.5 lg:py-3 border-b border-slate-700/80 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {sidebarPlural}
            </div>
            <div className="text-xs font-extrabold text-white truncate">
              {summary.project.projectName}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {activeRoom && (
              <div className="flex lg:hidden items-center gap-0.5 mr-1">
                <button
                  type="button"
                  data-sound="add"
                  onClick={() => handleDuplicateRoom(activeRoom)}
                  className="p-1.5 rounded bg-slate-800 text-slate-300"
                  title={`Duplicate Active ${sidebarLabel}`}
                >
                  <Copy className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  data-sound="edit"
                  onClick={() => setRenameRoom({ _id: activeRoom._id, name: activeRoom.name })}
                  className="p-1.5 rounded bg-slate-800 text-slate-300"
                  title={`Rename Active ${sidebarLabel}`}
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  data-sound="delete"
                  onClick={() => setConfirmDeleteRoom(activeRoom)}
                  className="p-1.5 rounded bg-slate-800 text-rose-400"
                  title={`Delete Active ${sidebarLabel}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            )}
            <button
              type="button"
              data-sound="add"
              onClick={() => setAddRoomOpen(true)}
              className="rounded-md bg-emerald-500 hover:bg-emerald-600 text-white p-1.5 shrink-0"
              title={`Add ${sidebarLabel}`}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex lg:flex-col overflow-x-auto lg:overflow-y-auto lg:flex-1 divide-x lg:divide-x-0 lg:divide-y divide-slate-800/70">
          {rooms.length === 0 && (
            <div className="p-3 lg:p-4 text-xs text-slate-400">
              No {sidebarPlural.toLowerCase()} yet. Tap <span className="text-emerald-400 font-bold">+</span> above to add a {sidebarLabel}.
            </div>
          )}
          {rooms.map((room) => {
            const isSel = activeRoom?._id === room._id && centerMode === 'register';
            return (
              <div
                key={room._id}
                role="button"
                tabIndex={0}
                data-sound="tab"
                onClick={() => handleSelectRoom(room)}
                className={`group px-3.5 py-2 lg:py-2.5 cursor-pointer flex items-center justify-between gap-2 transition-colors shrink-0 lg:shrink ${
                  isSel
                    ? 'bg-emerald-500 text-white font-bold'
                    : 'hover:bg-slate-800 text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs truncate">{room.name}</div>
                  <div
                    className={`text-[11px] font-mono ${
                      isSel ? 'text-emerald-50' : 'text-slate-400'
                    }`}
                  >
                    {formatINR(room.roomTotal)}
                  </div>
                </div>

                <div
                  className="hidden lg:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    data-sound="add"
                    onClick={() => handleDuplicateRoom(room)}
                    className="p-1 rounded hover:bg-black/20"
                    title={`Duplicate ${sidebarLabel}`}
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    data-sound="edit"
                    onClick={() => setRenameRoom({ _id: room._id, name: room.name })}
                    className="p-1 rounded hover:bg-black/20"
                    title={`Rename ${sidebarLabel}`}
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    data-sound="delete"
                    onClick={() => setConfirmDeleteRoom(room)}
                    className="p-1 rounded hover:bg-black/20"
                    title={`Delete ${sidebarLabel}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Column 2: Center Measurement Workspace */}
      <section
        className={`${
          mobileTab === 'measure' ? 'flex' : 'hidden'
        } lg:flex flex-1 min-w-0 min-h-0 flex-col bg-[#F1F5F9] overflow-hidden`}
      >
        {centerMode === 'register' && (
          <MeasurementRegister
            summary={summary}
            isProjectHierarchy={isProjectHierarchy}
            activeRoom={activeRoom}
            activeUnit={activeUnit}
            activeWindow={activeWindow}
            onSelectUnit={handleSelectUnit}
            onSelectWindow={(winId) => setSelectedWindowId(winId)}
            onAddRoom={() => setAddRoomOpen(true)}
            onSummaryUpdated={setSummary}
          />
        )}

        {centerMode === 'invoices' && (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
            <button
              type="button"
              onClick={() => setCenterMode('register')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Measurements
            </button>
            <ProjectInvoices summary={summary} />
          </div>
        )}

        {centerMode === 'rates' && (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
            <button
              type="button"
              onClick={() => setCenterMode('register')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Measurements
            </button>
            <ProjectSettingsTab summary={summary} onSummaryUpdated={setSummary} />
          </div>
        )}

        {/* Mobile Sticky Live Total Footer (Measure Tab) */}
        {centerMode === 'register' && (
          <div className="lg:hidden shrink-0 bg-[#22252A] text-white px-3.5 py-2 flex items-center justify-between gap-2 border-t border-slate-700">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-300 truncate">
                Total:{' '}
                <span className="text-sm font-black text-amber-400">
                  {formatINR(summary.totals?.netPayable || 0)}
                </span>
                <span className="ml-2 text-rose-400 font-bold">
                  Bal: {formatINR(summary.totals?.remainingBalance || 0)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileTab('bill')}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              <span>Bill &amp; Pay</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Column 3: Right Fixed Live Bill & Checkout Panel (Collapsible on Desktop) */}
      <div
        className={`${
          mobileTab === 'bill' ? 'flex flex-1 min-h-0' : 'hidden'
        } ${rightPanelOpen ? 'lg:flex' : 'lg:hidden'} lg:flex-initial lg:min-h-0`}
      >
        <RightBillPanel
          summary={summary}
          isProjectHierarchy={isProjectHierarchy}
          activeRoom={activeRoom}
          activeUnit={activeUnit}
          activeWindow={activeWindow}
          onSummaryUpdated={setSummary}
          onOpenRates={() => {
            setCenterMode('rates');
            setMobileTab('measure');
          }}
          onOpenInvoices={() => {
            setCenterMode('invoices');
            setMobileTab('measure');
          }}
        />
      </div>

      {/* Sidebar Entity Modals (Floor/Area in Project mode, Flat/Room in Floor mode) */}
      <Modal open={addRoomOpen} onClose={() => setAddRoomOpen(false)} title={`Add ${sidebarLabel}`}>
        <form onSubmit={handleAddRoom} className="space-y-4">
          <input
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder={
              isProjectHierarchy
                ? 'e.g. Ground Floor, First Floor, Second Floor'
                : 'e.g. Flat 101, Hall, Kitchen, Master Bedroom'
            }
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            required
            autoFocus
          />
          <div className="flex flex-wrap gap-1.5">
            {sidebarPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRoomName(preset)}
                className="rounded-full bg-slate-100 hover:bg-red-50 hover:text-red-700 px-3 py-1 text-xs font-medium"
              >
                {preset}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddRoomOpen(false)} className="rounded-lg border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">
              Add {sidebarLabel}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(renameRoom)} onClose={() => setRenameRoom(null)} title={`Rename ${sidebarLabel}`}>
        {renameRoom && (
          <form onSubmit={handleRenameRoom} className="space-y-4">
            <input
              type="text"
              value={renameRoom.name}
              onChange={(e) => setRenameRoom({ ...renameRoom, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              required
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameRoom(null)} className="rounded-lg border px-4 py-2 text-sm">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">
                Save
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDeleteRoom)}
        onClose={() => setConfirmDeleteRoom(null)}
        onConfirm={handleDeleteRoom}
        title={`Delete ${sidebarLabel}`}
        message={`Delete ${sidebarLabel.toLowerCase()} "${confirmDeleteRoom?.name}" and all ${
          isProjectHierarchy ? 'flats/rooms and windows/walls' : 'windows/walls'
        } inside it?`}
      />
    </div>
  );
}
