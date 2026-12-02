import React from 'react';
import { usePosStore } from '../store';

interface CategoryBarProps {
  categories: any[];
}

export const CategoryBar: React.FC<CategoryBarProps> = ({ categories }) => {
  const { activeCategoryId, setActiveCategory } = usePosStore();

  return (
    <div className="h-12 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 px-3 flex items-center space-x-2 overflow-x-auto scrollbar-none select-none transition-colors">
      <button
        onClick={() => setActiveCategory(null, 'All Items')}
        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
          activeCategoryId === null
            ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30 ring-1 ring-brand-400'
            : 'bg-white dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        All Items
      </button>

      {categories.map((cat) => {
        const isActive = activeCategoryId === cat.id;
        return (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id, cat.name)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center space-x-1.5 ${
              isActive
                ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30 ring-1 ring-brand-400'
                : 'bg-white dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: cat.colorCode || '#3b82f6' }}
            />
            <span>{cat.name}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded ${
              isActive
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400'
            }`}>
              {cat.items?.length || 0}
            </span>
          </button>
        );
      })}
    </div>
  );
};
