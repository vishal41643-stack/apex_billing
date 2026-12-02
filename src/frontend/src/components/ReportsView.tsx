import React, { useState, useEffect } from 'react';
import { usePosStore } from '../store';
import { api } from '../api';
import { X, TrendingUp, Receipt, IndianRupee, PieChart, FileText } from 'lucide-react';

export const ReportsView: React.FC = () => {
  const { isReportsModalOpen, setReportsModalOpen } = usePosStore();
  const [tab, setTab] = useState<'DASHBOARD' | 'SALES' | 'ITEMS' | 'GST'>('DASHBOARD');
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [salesData, setSalesData] = useState<any | null>(null);
  const [itemSales, setItemSales] = useState<any | null>(null);
  const [gstSummary, setGstSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isReportsModalOpen) {
      fetchReportData();
    }
  }, [isReportsModalOpen, tab]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      if (tab === 'DASHBOARD') {
        const res = await api.get('/reports/dashboard');
        setDashboard(res.data.data);
      } else if (tab === 'SALES') {
        const res = await api.get('/reports/sales');
        setSalesData(res.data.data);
      } else if (tab === 'ITEMS') {
        const res = await api.get('/reports/items');
        setItemSales(res.data.data);
      } else if (tab === 'GST') {
        const res = await api.get('/reports/gstr-1');
        setGstSummary(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load reports', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isReportsModalOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center z-50 p-6 select-none">
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl relative overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Sales & Financial Reports</h3>
            <div className="flex bg-slate-100 dark:bg-slate-900/80 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setTab('DASHBOARD')}
                className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                  tab === 'DASHBOARD' ? 'bg-brand-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setTab('SALES')}
                className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                  tab === 'SALES' ? 'bg-brand-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Sales Invoices
              </button>
              <button
                onClick={() => setTab('ITEMS')}
                className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                  tab === 'ITEMS' ? 'bg-brand-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Item Sales
              </button>
              <button
                onClick={() => setTab('GST')}
                className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                  tab === 'GST' ? 'bg-brand-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                GSTR-1 Summary
              </button>
            </div>
          </div>

          <button
            onClick={() => setReportsModalOpen(false)}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="h-full flex items-center justify-center text-slate-500 text-xs">
              Loading report data...
            </div>
          ) : tab === 'DASHBOARD' && dashboard ? (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Today's Gross Sales</span>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                    ₹{dashboard.totalGrossSales.toFixed(2)}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Invoices Count</span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">
                    {dashboard.totalInvoicesCount}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">GST Tax Collected</span>
                  <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono mt-1">
                    ₹{dashboard.totalTaxCollected.toFixed(2)}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Average Order Value</span>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono mt-1">
                    ₹{dashboard.averageBillValue.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Tender Collections */}
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-3">Today's Collections by Payment Method</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Cash Collection</span>
                    <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">₹{dashboard.collections.cash.toFixed(2)}</p>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-xs text-slate-500 dark:text-slate-400">UPI Collection</span>
                    <p className="text-lg font-bold text-brand-600 dark:text-brand-400 font-mono mt-0.5">₹{dashboard.collections.upi.toFixed(2)}</p>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Card Collection</span>
                    <p className="text-lg font-bold text-purple-600 dark:text-purple-400 font-mono mt-0.5">₹{dashboard.collections.card.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : tab === 'SALES' && salesData ? (
            <div className="space-y-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Total Invoices: <span className="font-bold text-slate-900 dark:text-white">{salesData.totalInvoices}</span> | Total Revenue: <span className="font-bold text-emerald-600 dark:text-emerald-400">₹{salesData.summary.totalSales.toFixed(2)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold">
                      <th className="py-2">Invoice #</th>
                      <th>Date</th>
                      <th>Customer</th>
                      <th>Cashier</th>
                      <th>Subtotal</th>
                      <th>Tax</th>
                      <th>Total (₹)</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                    {salesData.invoices.map((inv: any) => (
                      <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                        <td className="py-2.5 font-mono text-brand-600 dark:text-brand-400 font-medium">{inv.invoiceNumber}</td>
                        <td className="text-slate-500 dark:text-slate-400">{new Date(inv.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                        <td>{inv.customer?.name || 'Walk-in'}</td>
                        <td>{inv.cashier?.fullName || 'Cashier'}</td>
                        <td className="font-mono">₹{Number(inv.subtotalAmount).toFixed(2)}</td>
                        <td className="font-mono">₹{(Number(inv.cgstAmount) + Number(inv.sgstAmount)).toFixed(2)}</td>
                        <td className="font-mono font-bold text-slate-900 dark:text-white">₹{Number(inv.finalTotalAmount).toFixed(2)}</td>
                        <td>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${inv.status === 'PAID' ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'}`}>
                            {inv.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'ITEMS' && itemSales ? (
            <div className="space-y-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold">
                    <th className="py-2">Rank</th>
                    <th>Dish / Item Name</th>
                    <th>Quantity Sold</th>
                    <th>Total Revenue (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                  {itemSales.items.map((it: any, index: number) => (
                    <tr key={it.itemName} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                      <td className="py-2.5 font-mono text-slate-500">#{index + 1}</td>
                      <td className="font-semibold text-slate-900 dark:text-white">{it.itemName}</td>
                      <td className="font-mono">{it.quantity}</td>
                      <td className="font-mono font-bold text-emerald-600 dark:text-emerald-400">₹{it.totalRevenue.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === 'GST' && gstSummary ? (
            <div className="space-y-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold">
                    <th className="py-2">GST Slab</th>
                    <th>Taxable Value (₹)</th>
                    <th>CGST Amount (₹)</th>
                    <th>SGST Amount (₹)</th>
                    <th>Total Tax (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                  {gstSummary.slabs.map((slab: any) => (
                    <tr key={slab.taxRate} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                      <td className="py-2.5 font-bold text-brand-600 dark:text-brand-400">{slab.taxRate}% Slab</td>
                      <td className="font-mono">₹{slab.taxableAmount.toFixed(2)}</td>
                      <td className="font-mono">₹{slab.cgstAmount.toFixed(2)}</td>
                      <td className="font-mono">₹{slab.sgstAmount.toFixed(2)}</td>
                      <td className="font-mono font-bold text-slate-900 dark:text-white">₹{slab.totalTax.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
