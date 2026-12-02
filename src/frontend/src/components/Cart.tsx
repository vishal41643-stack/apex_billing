import React, { useState } from 'react';
import { usePosStore } from '../store';
import {
  Trash2,
  Plus,
  Minus,
  Percent,
  PauseCircle,
  PlayCircle,
  CreditCard,
  User,
  ShoppingBag,
  Car,
  UtensilsCrossed,
} from 'lucide-react';

export const Cart: React.FC = () => {
  const {
    cart,
    orderType,
    setOrderType,
    tableOrTokenLabel,
    setTableOrTokenLabel,
    customerPhone,
    customerName,
    setCustomer,
    updateQuantity,
    removeItem,
    clearCart,
    billDiscountType,
    billDiscountValue,
    setBillDiscount,
    getCalculations,
    setPaymentModalOpen,
  } = usePosStore();

  const [isDiscountOpen, setIsDiscountOpen] = useState(false);
  const [tempDiscVal, setTempDiscVal] = useState(billDiscountValue || 0);

  const calc = getCalculations();

  const handleApplyDiscount = () => {
    setBillDiscount(billDiscountType, Number(tempDiscVal));
    setIsDiscountOpen(false);
  };

  return (
    <div className="w-96 h-full bg-white dark:bg-slate-800/95 border-l border-slate-200 dark:border-slate-700 flex flex-col justify-between select-none transition-colors">
      {/* Top Header: Order Type & Customer Details */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-700 space-y-2.5">
        {/* Order Type Toggle */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-900/80 p-1 rounded-lg border border-slate-200 dark:border-slate-700/60">
          <button
            onClick={() => setOrderType('TAKEAWAY')}
            className={`flex items-center justify-center space-x-1 py-1 rounded text-xs font-semibold transition-all ${
              orderType === 'TAKEAWAY'
                ? 'bg-brand-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShoppingBag size={12} />
            <span>Takeaway</span>
          </button>
          <button
            onClick={() => setOrderType('DINE_IN')}
            className={`flex items-center justify-center space-x-1 py-1 rounded text-xs font-semibold transition-all ${
              orderType === 'DINE_IN'
                ? 'bg-brand-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UtensilsCrossed size={12} />
            <span>Dine-In</span>
          </button>
          <button
            onClick={() => setOrderType('DELIVERY')}
            className={`flex items-center justify-center space-x-1 py-1 rounded text-xs font-semibold transition-all ${
              orderType === 'DELIVERY'
                ? 'bg-brand-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Car size={12} />
            <span>Delivery</span>
          </button>
        </div>

        {/* Customer & Token inputs */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <input
            type="text"
            placeholder="Table / Token #"
            value={tableOrTokenLabel}
            onChange={(e) => setTableOrTokenLabel(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900/60 border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1.5 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
          />
          <input
            type="tel"
            placeholder="Customer Phone"
            value={customerPhone}
            onChange={(e) => setCustomer(e.target.value, customerName)}
            className="bg-slate-50 dark:bg-slate-900/60 border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1.5 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
          />
        </div>
      </div>

      {/* Cart Line Items */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
            <ShoppingBag size={32} className="mb-2 opacity-40" />
            <p className="text-xs">Cart is empty</p>
            <p className="text-[10px] text-slate-400 dark:text-slate-600 mt-0.5">Click items or scan barcode to add</p>
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.id}
              className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/60 rounded-xl p-2.5 flex items-center justify-between text-xs"
            >
              <div className="flex-1 pr-2">
                <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                  {item.itemName}
                </div>
                {item.variantName && (
                  <div className="text-[10px] text-brand-600 dark:text-brand-400 font-medium">
                    {item.variantName}
                  </div>
                )}
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  ₹{item.unitPrice.toFixed(0)} × {item.quantity} = ₹{(item.unitPrice * item.quantity).toFixed(2)}
                </div>
              </div>

              {/* Quantity Controls */}
              <div className="flex items-center space-x-1.5 bg-white dark:bg-slate-800 rounded-lg p-0.5 border border-slate-300 dark:border-slate-700">
                <button
                  onClick={() => updateQuantity(item.id, -1)}
                  className="w-6 h-6 rounded flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-90"
                >
                  <Minus size={11} />
                </button>
                <span className="w-5 text-center font-bold text-slate-900 dark:text-white text-xs">
                  {item.quantity}
                </span>
                <button
                  onClick={() => updateQuantity(item.id, 1)}
                  className="w-6 h-6 rounded flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-90"
                >
                  <Plus size={11} />
                </button>
              </div>

              {/* Remove */}
              <button
                onClick={() => removeItem(item.id)}
                className="ml-2 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 p-1 rounded"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Financial Summary & Actions Box */}
      <div className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Subtotal</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">₹{calc.subtotalAmount.toFixed(2)}</span>
          </div>

          {calc.totalDiscountAmount > 0 && (
            <div className="flex justify-between text-amber-600 dark:text-amber-400">
              <span>Discount</span>
              <span className="font-mono">- ₹{calc.totalDiscountAmount.toFixed(2)}</span>
            </div>
          )}

          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Tax (CGST + SGST)</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">₹{calc.totalTax.toFixed(2)}</span>
          </div>

          {calc.roundOffAmount !== 0 && (
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Round-off</span>
              <span className="font-mono">₹{calc.roundOffAmount.toFixed(2)}</span>
            </div>
          )}

          <div className="flex justify-between items-baseline pt-2 border-t border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-extrabold text-base">
            <span>Total Payable</span>
            <span className="font-mono text-xl text-emerald-600 dark:text-emerald-400">
              ₹{calc.finalTotalAmount.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <button
            onClick={() => setIsDiscountOpen(true)}
            disabled={cart.length === 0}
            className="flex items-center justify-center space-x-1 py-2 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 transition-colors"
          >
            <Percent size={12} />
            <span>Disc (F8)</span>
          </button>

          <button
            onClick={clearCart}
            disabled={cart.length === 0}
            className="flex items-center justify-center space-x-1 py-2 bg-white hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-300 disabled:opacity-40 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 transition-colors"
          >
            <Trash2 size={12} />
            <span>Clear</span>
          </button>

          <button
            onClick={() => setPaymentModalOpen(true)}
            disabled={cart.length === 0}
            className="col-span-1 flex items-center justify-center space-x-1 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg text-xs font-bold shadow-md shadow-emerald-600/30 transition-all active:scale-[0.98]"
          >
            <CreditCard size={13} />
            <span>Settle (F10)</span>
          </button>
        </div>
      </div>

      {/* Discount Configuration Modal */}
      {isDiscountOpen && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-xs p-4 shadow-2xl">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Apply Bill Discount</h4>
            <div className="flex space-x-2 mb-3">
              <button
                onClick={() => setBillDiscount('PERCENT', tempDiscVal)}
                className={`flex-1 py-1 rounded text-xs font-bold ${
                  billDiscountType === 'PERCENT' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Percent (%)
              </button>
              <button
                onClick={() => setBillDiscount('FLAT', tempDiscVal)}
                className={`flex-1 py-1 rounded text-xs font-bold ${
                  billDiscountType === 'FLAT' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Flat (₹)
              </button>
            </div>
            <input
              type="number"
              value={tempDiscVal}
              onChange={(e) => setTempDiscVal(Number(e.target.value))}
              placeholder="Discount value..."
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white font-mono text-sm mb-4 focus:outline-none focus:border-brand-500"
            />
            <div className="flex space-x-2">
              <button
                onClick={() => setIsDiscountOpen(false)}
                className="flex-1 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-lg text-xs text-slate-800 dark:text-slate-200 font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyDiscount}
                className="flex-1 py-2 bg-brand-600 hover:bg-brand-500 rounded-lg text-xs text-white font-bold"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
