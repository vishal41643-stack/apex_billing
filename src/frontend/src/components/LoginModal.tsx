import React, { useState } from 'react';
import { api } from '../api';
import { usePosStore } from '../store';
import { Utensils, Lock, User, AlertCircle, Sun, Moon } from 'lucide-react';

interface LoginModalProps {
  onSuccess: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onSuccess }) => {
  const { setUser, setShift, theme, toggleTheme } = usePosStore();
  const [username, setUsername] = useState('cashier1');
  const [password, setPassword] = useState('Admin@123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);

      const res = await api.post('/auth/login', {
        username,
        password,
        terminalUuid: 'DEFAULT-COUNTER-HW-UUID-01',
      });

      const { user, tokens } = res.data.data;
      localStorage.setItem('apex_access_token', tokens.accessToken);
      localStorage.setItem('apex_refresh_token', tokens.refreshToken);
      if (user.terminal) {
        localStorage.setItem('apex_terminal_id', user.terminal.id);
      }

      setUser(user);

      // Check current shift
      try {
        const shiftRes = await api.get('/shifts/current');
        setShift(shiftRes.data.data);
      } catch (shiftErr) {
        setShift(null);
      }

      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-100 dark:bg-slate-950 flex items-center justify-center z-50 p-4 select-none transition-colors">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-sm p-8 shadow-2xl space-y-6 relative">
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="absolute right-4 top-4 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 border border-slate-200 dark:border-slate-700 transition-colors"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-brand-600 rounded-2xl flex items-center justify-center text-white mx-auto shadow-lg shadow-brand-500/30">
            <Utensils size={24} />
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">APEX<span className="text-brand-500">BILLING</span></h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Restaurant POS & Fast Billing Terminal</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center space-x-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Username / Cashier ID</label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-lg shadow-brand-600/30 transition-all active:scale-[0.98]"
          >
            {loading ? 'Authenticating...' : 'Sign In to Terminal'}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between text-[11px] text-slate-500">
          <button
            type="button"
            onClick={() => {
              setUsername('cashier1');
              setPassword('Admin@123');
            }}
            className="hover:text-brand-600 dark:hover:text-brand-400"
          >
            Login as Cashier
          </button>
          <button
            type="button"
            onClick={() => {
              setUsername('admin');
              setPassword('Admin@123');
            }}
            className="hover:text-brand-600 dark:hover:text-brand-400"
          >
            Login as Admin
          </button>
        </div>
      </div>
    </div>
  );
};
