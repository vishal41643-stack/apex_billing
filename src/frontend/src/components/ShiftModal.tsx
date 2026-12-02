import React, { useState } from 'react';
import { usePosStore } from '../store';
import { api } from '../api';
import { X, DollarSign, Lock, AlertTriangle, CheckCircle, ArrowDownRight, ArrowUpRight } from 'lucide-react';

export const ShiftModal: React.FC = () => {
  const { shift, setShift, isShiftModalOpen, setShiftModalOpen } = usePosStore();
  const [openingFloat, setOpeningFloat] = useState('1500');
  const [actualCashCount, setActualCashCount] = useState('');
  const [pettyType, setPettyType] = useState<'PAY_IN' | 'PAY_OUT'>('PAY_OUT');
  const [pettyAmount, setPettyAmount] = useState('');
  const [pettyReason, setPettyReason] = useState('');
  const [zReportData, setZReportData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleOpenShift = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.post('/shifts/open', {
        openingFloat: Number(openingFloat),
      });
      setShift(res.data.data);
      setShiftModalOpen(false);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRecordPetty = async () => {
    try {
      setLoading(true);
      setError(null);
      await api.post('/shifts/cash-movement', {
        type: pettyType,
        amount: Number(pettyAmount),
        reason: pettyReason,
      });
      const refreshRes = await api.get('/shifts/current');
      setShift(refreshRes.data.data);
      setPettyAmount('');
      setPettyReason('');
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCloseShift = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.post(`/shifts/${shift.id}/close`, {
        actualCashCounted: Number(actualCashCount),
      });
      setZReportData(res.data.data.summary);
      setShift(null);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isShiftModalOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center z-50 p-4 select-none">
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-md p-6 shadow-2xl relative">
        <button
          onClick={() => {
            setZReportData(null);
            setShiftModalOpen(false);
          }}
          className="absolute right-4 top-4 p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <X size={20} />
        </button>

        {zReportData ? (
          /* Z-Report Summary Screen */
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle size={22} />
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">Shift Closed (Z-Report)</h3>
            </div>

            <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4 text-xs space-y-2">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Opening Float</span>
                <span className="font-mono text-slate-900 dark:text-white">₹{zReportData.openingFloat.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Total Cash Sales</span>
                <span className="font-mono text-slate-900 dark:text-white">₹{zReportData.totalCashSales.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Total UPI Sales</span>
                <span className="font-mono text-slate-900 dark:text-white">₹{zReportData.totalUpiSales.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Total Pay-In / Pay-Out</span>
                <span className="font-mono text-slate-900 dark:text-white">+₹{zReportData.totalPayIn} / -₹{zReportData.totalPayOut}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold text-slate-900 dark:text-white">
                <span>System Expected Cash</span>
                <span className="font-mono">₹{zReportData.expectedCash.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-brand-600 dark:text-brand-400 font-bold">
                <span>Actual Cash Counted</span>
                <span className="font-mono">₹{zReportData.actualCounted.toFixed(2)}</span>
              </div>
              <div
                className={`flex justify-between font-extrabold pt-1 ${
                  zReportData.discrepancy < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : zReportData.discrepancy > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <span>Discrepancy (Variance)</span>
                <span className="font-mono">
                  {zReportData.discrepancy >= 0 ? '+' : ''}₹{zReportData.discrepancy.toFixed(2)}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                setZReportData(null);
                setShiftModalOpen(false);
              }}
              className="w-full py-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold"
            >
              Done
            </button>
          </div>
        ) : !shift || shift.status === 'CLOSED' ? (
          /* Open Shift Form */
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-brand-600 dark:text-brand-400">
              <DollarSign size={22} />
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Open Cashier Shift</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Enter physical opening cash float in the drawer.</p>

            {error && <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs rounded-xl">{error}</div>}

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Opening Cash Float (₹)</label>
              <input
                type="number"
                value={openingFloat}
                onChange={(e) => setOpeningFloat(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 focus:outline-none focus:border-brand-500"
              />
            </div>

            <button
              onClick={handleOpenShift}
              disabled={loading}
              className="w-full py-3 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold shadow-lg"
            >
              {loading ? 'Opening Shift...' : 'Confirm & Open Shift'}
            </button>
          </div>
        ) : (
          /* Active Shift Details & Close Form */
          <div className="space-y-5">
            <div>
              <div className="flex items-center space-x-2 text-emerald-600 dark:text-emerald-400 mb-1">
                <Lock size={18} />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Active Cashier Shift</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Opened at: {new Date(shift.openedAt).toLocaleTimeString()}</p>
            </div>

            {error && <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs rounded-xl">{error}</div>}

            {/* Petty Cash Entry Accordion */}
            <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-3 space-y-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">Petty Cash In / Out</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setPettyType('PAY_OUT')}
                  className={`py-1 rounded text-xs font-bold flex items-center justify-center space-x-1 ${
                    pettyType === 'PAY_OUT' ? 'bg-rose-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-transparent'
                  }`}
                >
                  <ArrowUpRight size={12} />
                  <span>Cash Out (Expense)</span>
                </button>
                <button
                  onClick={() => setPettyType('PAY_IN')}
                  className={`py-1 rounded text-xs font-bold flex items-center justify-center space-x-1 ${
                    pettyType === 'PAY_IN' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-transparent'
                  }`}
                >
                  <ArrowDownRight size={12} />
                  <span>Cash In (Deposit)</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Amount ₹"
                  value={pettyAmount}
                  onChange={(e) => setPettyAmount(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Reason..."
                  value={pettyReason}
                  onChange={(e) => setPettyReason(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <button
                onClick={handleRecordPetty}
                disabled={!pettyAmount || !pettyReason}
                className="w-full py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-40 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-lg"
              >
                Record Movement
              </button>
            </div>

            {/* Blind Close Section */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-3">
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 block">Close Shift (Blind Cash Count)</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Count all physical notes and coins in the drawer and enter the total below:
              </p>
              <input
                type="number"
                placeholder="Counted cash amount (₹)..."
                value={actualCashCount}
                onChange={(e) => setActualCashCount(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 focus:outline-none focus:border-brand-500"
              />

              <button
                onClick={handleCloseShift}
                disabled={!actualCashCount || loading}
                className="w-full py-3 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white rounded-xl text-xs font-extrabold shadow-lg"
              >
                {loading ? 'Closing...' : 'Blind Close & Print Z-Report'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
