import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Calculator,
  Receipt,
  CheckCircle2,
  FolderKanban,
  Printer,
  Save,
  FileSpreadsheet,
} from 'lucide-react';
import ProjectModal from '../components/ProjectModal.jsx';

export default function NewTerminalPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [newBillOpen, setNewBillOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState('measure');

  const savedInvoiceNumber = searchParams.get('saved');
  const savedInvoiceId = searchParams.get('savedId');

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
      {/* Mobile Workspace Switcher */}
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
          <span>Measure</span>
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
          <span>Bill • ₹0</span>
        </button>
      </div>

      {/* Column 1: Empty Rooms Sidebar */}
      <aside
        className={`${
          mobileTab === 'measure' ? 'flex' : 'hidden'
        } lg:flex w-full lg:w-56 shrink-0 bg-[#22252A] text-slate-200 flex-col border-b lg:border-b-0 lg:border-r border-slate-800`}
      >
        <div className="px-3.5 py-2.5 lg:py-3 border-b border-slate-700/80 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Floors / Areas
            </div>
            <div className="text-xs font-extrabold text-white truncate">New Empty Cart</div>
          </div>
          <button
            type="button"
            data-sound="add"
            onClick={() => setNewBillOpen(true)}
            className="rounded-md bg-emerald-500 hover:bg-emerald-600 text-white p-1.5 shrink-0"
            title="Start New Bill"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-3.5 text-xs text-slate-400">
          Cart cleared. Click <span className="text-emerald-400 font-bold">+</span> to start a new
          customer bill.
        </div>
      </aside>

      {/* Column 2: Center Ready State */}
      <section
        className={`${
          mobileTab === 'measure' ? 'flex' : 'hidden'
        } lg:flex flex-1 min-w-0 min-h-0 flex-col bg-[#F1F5F9] overflow-y-auto p-4 sm:p-8`}
      >
        <div className="max-w-lg w-full mx-auto my-auto space-y-4">
          {savedInvoiceNumber && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900 flex items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="truncate">
                  Bill <strong>{savedInvoiceNumber}</strong> saved &amp; printed. Cart is now clear.
                </span>
              </div>
              {savedInvoiceId && (
                <Link
                  to={`/invoices/${savedInvoiceId}`}
                  className="shrink-0 font-bold text-emerald-700 hover:underline text-xs"
                >
                  View Bill
                </Link>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
            <div className="mx-auto h-12 w-12 rounded-xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center">
              <Calculator className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900">Ready for Next Bill</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Your previous bill remains safely saved in All Bills &amp; Projects. Start a new bill
                to begin adding floors, flats/rooms, and measurements.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                data-sound="add"
                onClick={() => setNewBillOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 text-sm font-bold shadow-xs"
              >
                <Plus className="h-4 w-4" />
                Start New Bill
              </button>
              <Link
                to="/projects"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 text-sm font-semibold"
              >
                <FolderKanban className="h-4 w-4" />
                All Bills &amp; Projects
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Column 3: Empty Right Cart Panel */}
      <aside
        className={`${
          mobileTab === 'bill' ? 'flex' : 'hidden'
        } lg:flex w-full lg:w-[390px] xl:w-[420px] shrink-0 bg-white lg:border-l border-slate-200 flex-col min-h-0 overflow-hidden`}
      >
        <div className="grid grid-cols-3 bg-[#262930] text-white text-xs font-bold shrink-0">
          <div className="py-2 lg:py-3 text-center border-r border-slate-700 text-slate-300">
            Flat / Room
          </div>
          <div className="py-2 lg:py-3 text-center border-r border-slate-700 text-slate-300">
            Floor / Area
          </div>
          <div className="py-2 lg:py-3 text-center bg-red-600 text-white">Full Sum-up</div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400">
          Cart is empty. Click <strong className="text-slate-600 mt-1">Start New Bill</strong> to add items.
        </div>

        <div className="bg-[#22252A] text-white p-3 lg:p-3.5 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-700">
            <div>
              <span className="text-xs lg:text-sm font-bold text-slate-300">Total </span>
              <span className="text-lg lg:text-xl font-black text-amber-400">₹0</span>
            </div>
            <div className="text-right text-[11px] lg:text-xs">
              <div className="text-emerald-400 font-semibold">Paid: ₹0</div>
              <div className="text-rose-400 font-extrabold">Bal: ₹0</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            <button
              type="button"
              disabled
              className="rounded-md bg-slate-700 opacity-40 py-2 px-1 text-[11px] lg:text-xs font-bold text-white flex items-center justify-center gap-1"
            >
              <Save className="h-3.5 w-3.5" /> Save Bill
            </button>
            <button
              type="button"
              disabled
              className="rounded-md bg-red-600 opacity-40 py-2 px-1 text-[11px] lg:text-xs font-bold text-white flex items-center justify-center gap-1"
            >
              <Printer className="h-3.5 w-3.5" /> Save &amp; Print
            </button>
            <button
              type="button"
              disabled
              className="rounded-md bg-emerald-600 opacity-40 py-2 px-1 text-[11px] lg:text-xs font-bold text-white flex items-center justify-center gap-1"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </button>
          </div>
        </div>
      </aside>

      <ProjectModal
        open={newBillOpen}
        onClose={() => setNewBillOpen(false)}
        onCreated={(created) => navigate(`/projects/${created.project._id}`)}
      />
    </div>
  );
}
