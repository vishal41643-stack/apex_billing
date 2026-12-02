import React, { useState, useEffect } from 'react';
import { api } from './api';
import { usePosStore } from './store';
import { Header } from './components/Header';
import { CategoryBar } from './components/CategoryBar';
import { ItemGrid } from './components/ItemGrid';
import { Cart } from './components/Cart';
import { PaymentModal } from './components/PaymentModal';
import { ShiftModal } from './components/ShiftModal';
import { ReportsView } from './components/ReportsView';
import { LoginModal } from './components/LoginModal';
import { HelpCircle, X } from 'lucide-react';

export const App: React.FC = () => {
  const {
    user,
    setUser,
    setShift,
    cart,
    setPaymentModalOpen,
    setReportsModalOpen,
    isPaymentModalOpen,
    isShiftModalOpen,
    isReportsModalOpen,
  } = usePosStore();

  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('apex_access_token'));

  // Initial load
  useEffect(() => {
    if (isAuthenticated) {
      loadInitialData();
    } else {
      setLoading(false);
    }

    const handleUnauthorized = () => setIsAuthenticated(false);
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [isAuthenticated]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      // Fetch user profile
      const meRes = await api.get('/auth/me');
      setUser(meRes.data.data.user);

      // Fetch active shift
      try {
        const shiftRes = await api.get('/shifts/current');
        setShift(shiftRes.data.data);
      } catch {
        setShift(null);
      }

      // Fetch Menu Catalog
      const menuRes = await api.get('/menu/catalog');
      setCategories(menuRes.data.data);
    } catch (err) {
      console.error('Initialization error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcut if user is typing in an input
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';

      if (e.key === 'F1') {
        e.preventDefault();
        setShowHelp((prev) => !prev);
      } else if (e.key === 'F2') {
        e.preventDefault();
        const searchInput = document.getElementById('pos-item-search');
        if (searchInput) searchInput.focus();
      } else if (e.key === 'F9') {
        e.preventDefault();
        setReportsModalOpen(!isReportsModalOpen);
      } else if (e.key === 'F10' || (e.code === 'Space' && !isInput && cart.length > 0)) {
        if (!isPaymentModalOpen && cart.length > 0) {
          e.preventDefault();
          setPaymentModalOpen(true);
        }
      } else if (e.key === 'Escape') {
        setShowHelp(false);
        setPaymentModalOpen(false);
        setReportsModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, isPaymentModalOpen, isReportsModalOpen]);

  if (!isAuthenticated) {
    return <LoginModal onSuccess={() => setIsAuthenticated(true)} />;
  }

  if (loading) {
    return (
      <div className="h-screen w-screen bg-slate-100 dark:bg-slate-900 flex flex-col items-center justify-center text-slate-900 dark:text-white space-y-3">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Connecting to ApexBilling Counter Server...</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Header */}
      <Header />

      {/* Main POS Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side: Category Selector & Item Grid */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          <CategoryBar categories={categories} />
          <ItemGrid categories={categories} />
        </div>

        {/* Right Side: Persistent Cart & Settlement */}
        <Cart />
      </div>

      {/* Floating F1 Help Button */}
      <button
        onClick={() => setShowHelp(true)}
        className="fixed bottom-3 left-3 bg-white/95 hover:bg-slate-100 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-2 rounded-full border border-slate-300 dark:border-slate-700 shadow-lg text-xs flex items-center space-x-1"
        title="Keyboard Shortcuts (F1)"
      >
        <HelpCircle size={16} />
        <span className="font-mono text-[10px]">F1</span>
      </button>

      {/* Modals */}
      <PaymentModal />
      <ShiftModal />
      <ReportsView />

      {/* F1 Keyboard Shortcuts Cheat Sheet Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-4 select-none">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                <HelpCircle size={18} className="text-brand-600 dark:text-brand-400" />
                <span>Cashier Keyboard Shortcuts</span>
              </h3>
              <button onClick={() => setShowHelp(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Quick Item Search</span>
                <kbd className="bg-white dark:bg-slate-800 px-2 py-0.5 rounded font-mono font-bold text-brand-600 dark:text-brand-400 border border-slate-300 dark:border-slate-700">F2</kbd>
              </div>
              <div className="flex justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Apply Bill Discount</span>
                <kbd className="bg-white dark:bg-slate-800 px-2 py-0.5 rounded font-mono font-bold text-brand-600 dark:text-brand-400 border border-slate-300 dark:border-slate-700">F8</kbd>
              </div>
              <div className="flex justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Sales Reports Dashboard</span>
                <kbd className="bg-white dark:bg-slate-800 px-2 py-0.5 rounded font-mono font-bold text-brand-600 dark:text-brand-400 border border-slate-300 dark:border-slate-700">F9</kbd>
              </div>
              <div className="flex justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Settle Payment & Print</span>
                <kbd className="bg-white dark:bg-slate-800 px-2 py-0.5 rounded font-mono font-bold text-emerald-600 dark:text-emerald-400 border border-slate-300 dark:border-slate-700">F10 or Space</kbd>
              </div>
              <div className="flex justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-700 dark:text-slate-300">Close / Cancel Modal</span>
                <kbd className="bg-white dark:bg-slate-800 px-2 py-0.5 rounded font-mono font-bold text-rose-600 dark:text-rose-400 border border-slate-300 dark:border-slate-700">ESC</kbd>
              </div>
            </div>

            <button
              onClick={() => setShowHelp(false)}
              className="w-full py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-900 dark:text-white rounded-xl text-xs font-bold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
