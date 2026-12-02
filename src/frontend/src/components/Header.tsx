import React, { useEffect, useState } from 'react';
import { usePosStore } from '../store';
import { Utensils, Clock, DollarSign, BarChart3, LogOut, Monitor, Sun, Moon } from 'lucide-react';

export const Header: React.FC = () => {
  const { user, shift, theme, toggleTheme, setShiftModalOpen, setReportsModalOpen } = usePosStore();
  const [time, setTime] = useState(new Date().toLocaleTimeString('en-IN', { hour12: true }));

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString('en-IN', { hour12: true }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('apex_access_token');
    window.location.reload();
  };

  return (
    <header className="h-14 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 flex items-center justify-between text-sm select-none transition-colors">
      {/* Brand & Branch */}
      <div className="flex items-center space-x-3">
        <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold shadow-md shadow-brand-500/30">
          <Utensils size={18} />
        </div>
        <div>
          <span className="font-extrabold text-base tracking-wide text-slate-900 dark:text-white">APEX<span className="text-brand-500">BILLING</span></span>
          <span className="ml-2 text-xs bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-medium">
            {user?.branchName || 'Main Counter'}
          </span>
        </div>
      </div>

      {/* Terminal & Shift Status */}
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-1.5 text-xs text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/60 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700">
          <Monitor size={14} className="text-emerald-600 dark:text-emerald-400" />
          <span>{user?.terminal?.code || 'COUNTER-01'}</span>
        </div>

        <button
          onClick={() => setShiftModalOpen(true)}
          className={`flex items-center space-x-1.5 text-xs px-2.5 py-1 rounded-md border transition-colors ${
            shift && shift.status === 'OPEN'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/80'
              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-600 hover:bg-amber-100 dark:hover:bg-amber-900/80 animate-pulse'
          }`}
        >
          <DollarSign size={14} />
          <span>{shift && shift.status === 'OPEN' ? `Shift Open (Float: ₹${shift.openingFloat})` : 'No Open Shift (Click to Open)'}</span>
        </button>

        <button
          onClick={() => setReportsModalOpen(true)}
          className="flex items-center space-x-1.5 text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 px-2.5 py-1 rounded-md transition-colors border border-slate-200 dark:border-transparent"
        >
          <BarChart3 size={14} className="text-indigo-600 dark:text-indigo-400" />
          <span>Reports (F9)</span>
        </button>

        <div className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Clock size={14} />
          <span>{time}</span>
        </div>
      </div>

      {/* User Profile & Actions */}
      <div className="flex items-center space-x-3">
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 border border-slate-200 dark:border-slate-600 transition-colors"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="text-right">
          <div className="text-xs font-semibold text-slate-900 dark:text-white">{user?.fullName || 'Cashier'}</div>
          <div className="text-[10px] text-brand-600 dark:text-brand-400 uppercase tracking-wider">{user?.role || 'CASHIER'}</div>
        </div>

        <button
          onClick={handleLogout}
          title="Logout"
          className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-600 dark:bg-slate-700/60 dark:hover:bg-rose-600/80 text-slate-600 dark:text-slate-300 hover:text-white transition-colors"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
};
