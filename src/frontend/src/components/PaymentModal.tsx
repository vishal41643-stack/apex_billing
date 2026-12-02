import React, { useState, useEffect } from 'react';
import { usePosStore } from '../store';
import { api } from '../api';
import { X, QrCode, Banknote, CreditCard, Printer, CheckCircle2, AlertCircle } from 'lucide-react';

export const PaymentModal: React.FC = () => {
  const {
    cart,
    orderType,
    tableOrTokenLabel,
    customerPhone,
    customerName,
    billDiscountType,
    billDiscountValue,
    getCalculations,
    clearCart,
    isPaymentModalOpen,
    setPaymentModalOpen,
  } = usePosStore();

  const calc = getCalculations();
  const [selectedMethod, setSelectedMethod] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
  const [cashTendered, setCashTendered] = useState<string>(String(calc.finalTotalAmount));
  const [upiQrData, setUpiQrData] = useState<string | null>(null);
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<any | null>(null);

  // Load dynamic UPI QR code when UPI tab is selected
  useEffect(() => {
    if (selectedMethod === 'UPI' && isPaymentModalOpen && !upiQrData) {
      const fetchUpi = async () => {
        try {
          const res = await api.post('/payments/dynamic-upi', {
            invoiceNumber: 'DYN-' + Date.now().toString().slice(-6),
            amount: calc.finalTotalAmount,
          });
          setUpiQrData(res.data.data.qrCodeDataUrl);
        } catch (err: any) {
          console.error('Failed to load dynamic UPI QR', err);
        }
      };
      fetchUpi();
    }
  }, [selectedMethod, isPaymentModalOpen]);

  const changeDue = Math.max(0, Number(cashTendered || 0) - calc.finalTotalAmount);

  const handleSettle = async () => {
    try {
      setLoading(true);
      setError(null);

      // 1. Create Invoice
      const invoiceRes = await api.post('/invoices', {
        orderType,
        tableOrTokenLabel,
        customerPhone: customerPhone || undefined,
        customerName: customerName || undefined,
        items: cart.map((i) => ({
          menuItemId: i.menuItemId,
          itemName: i.itemName,
          variantName: i.variantName,
          hsnCode: i.hsnCode,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          discountAmount: i.discountAmount,
          taxRate: i.taxRate,
        })),
        billDiscountType: billDiscountValue > 0 ? billDiscountType : undefined,
        billDiscountValue: billDiscountValue > 0 ? billDiscountValue : undefined,
      });

      const invoice = invoiceRes.data.data;

      // 2. Settle Payment
      const paymentRes = await api.post('/payments/settle', {
        invoiceId: invoice.id,
        cashTendered: selectedMethod === 'CASH' ? Number(cashTendered) : undefined,
        payments: [
          {
            paymentMethod: selectedMethod,
            amount: calc.finalTotalAmount,
            transactionReference: transactionRef || undefined,
          },
        ],
      });

      // 3. Trigger Print
      try {
        await api.post(`/invoices/${invoice.id}/print`);
      } catch (printErr) {
        console.warn('Printer output buffer generated');
      }

      setSuccessResult({
        invoiceNumber: invoice.invoiceNumber,
        totalPaid: calc.finalTotalAmount,
        changeDue: paymentRes.data.data.changeDue,
      });

      clearCart();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Payment settlement failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setSuccessResult(null);
    setPaymentModalOpen(false);
    setUpiQrData(null);
  };

  if (!isPaymentModalOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-lg p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-100 select-none">
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <X size={20} />
        </button>

        {successResult ? (
          /* Success Screen */
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-500/10">
              <CheckCircle2 size={36} />
            </div>

            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">Payment Successful!</h3>
              <p className="text-sm font-mono text-brand-600 dark:text-brand-400 mt-1">{successResult.invoiceNumber}</p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4 max-w-xs mx-auto space-y-2 text-xs">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Amount Paid</span>
                <span className="font-bold text-slate-900 dark:text-white font-mono">₹{successResult.totalPaid.toFixed(2)}</span>
              </div>
              {successResult.changeDue > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                  <span>Change Return</span>
                  <span className="font-mono">₹{successResult.changeDue.toFixed(2)}</span>
                </div>
              )}
            </div>

            <div className="flex justify-center space-x-3 pt-2">
              <button
                onClick={handleClose}
                className="px-6 py-2.5 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl shadow-lg transition-all"
              >
                Start Next Order (Space)
              </button>
            </div>
          </div>
        ) : (
          /* Normal Settlement Form */
          <div>
            <div className="mb-4">
              <span className="text-xs text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wider">Payment Settlement</span>
              <div className="flex items-baseline space-x-2 mt-0.5">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-white">Total:</span>
                <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  ₹{calc.finalTotalAmount.toFixed(2)}
                </span>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center space-x-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Payment Method Selector Tabs */}
            <div className="grid grid-cols-3 gap-2 mb-5">
              <button
                onClick={() => setSelectedMethod('CASH')}
                className={`py-3 rounded-xl text-xs font-bold flex flex-col items-center justify-center space-y-1 transition-all border ${
                  selectedMethod === 'CASH'
                    ? 'bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-600/30 ring-2 ring-emerald-400'
                    : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Banknote size={20} />
                <span>Cash</span>
              </button>

              <button
                onClick={() => setSelectedMethod('UPI')}
                className={`py-3 rounded-xl text-xs font-bold flex flex-col items-center justify-center space-y-1 transition-all border ${
                  selectedMethod === 'UPI'
                    ? 'bg-brand-600 text-white border-brand-400 shadow-md shadow-brand-600/30 ring-2 ring-brand-400'
                    : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <QrCode size={20} />
                <span>Dynamic UPI</span>
              </button>

              <button
                onClick={() => setSelectedMethod('CARD')}
                className={`py-3 rounded-xl text-xs font-bold flex flex-col items-center justify-center space-y-1 transition-all border ${
                  selectedMethod === 'CARD'
                    ? 'bg-purple-600 text-white border-purple-400 shadow-md shadow-purple-600/30 ring-2 ring-purple-400'
                    : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <CreditCard size={20} />
                <span>Debit/Credit Card</span>
              </button>
            </div>

            {/* Dynamic Tab Content */}
            {selectedMethod === 'CASH' && (
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/70 rounded-2xl p-4 mb-5 space-y-3">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">Cash Tendered by Customer (₹)</label>
                <input
                  type="number"
                  autoFocus
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 focus:outline-none focus:border-brand-500"
                />

                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Change Due to Customer:</span>
                  <span className="font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
                    ₹{changeDue.toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {selectedMethod === 'UPI' && (
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/70 rounded-2xl p-4 mb-5 flex flex-col items-center justify-center space-y-3">
                {upiQrData ? (
                  <div className="bg-white p-2 rounded-xl shadow-lg border border-slate-200 dark:border-transparent">
                    <img src={upiQrData} alt="UPI Dynamic QR Code" className="w-44 h-44" />
                  </div>
                ) : (
                  <div className="w-44 h-44 bg-slate-200 dark:bg-slate-800 rounded-xl flex items-center justify-center text-xs text-slate-500 animate-pulse">
                    Generating Dynamic QR...
                  </div>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Customer scans with GPay, PhonePe, or Paytm</p>
                <input
                  type="text"
                  placeholder="Last 4 digits of UTR / Reference (Optional)"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 text-center focus:outline-none focus:border-brand-500"
                />
              </div>
            )}

            {selectedMethod === 'CARD' && (
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/70 rounded-2xl p-4 mb-5 space-y-3">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">Swipe/Insert card on EDC machine</label>
                <input
                  type="text"
                  placeholder="Approval Code / Batch Ref #"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
              </div>
            )}

            {/* Settle & Print Button */}
            <button
              onClick={handleSettle}
              disabled={loading}
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center space-x-2 transition-all active:scale-[0.99]"
            >
              <Printer size={18} />
              <span>{loading ? 'Processing & Printing...' : 'Confirm Payment & Print (Enter)'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
