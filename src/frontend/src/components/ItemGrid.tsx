import React, { useState } from 'react';
import { usePosStore } from '../store';
import { Search, Plus, Layers, X } from 'lucide-react';

interface ItemGridProps {
  categories: any[];
}

export const ItemGrid: React.FC<ItemGridProps> = ({ categories }) => {
  const { activeCategoryId, searchQuery, setSearchQuery, addItem } = usePosStore();
  const [variantModalItem, setVariantModalItem] = useState<any | null>(null);

  // Filter items based on category and search query
  let itemsToDisplay: any[] = [];

  if (activeCategoryId) {
    const matchedCategory = categories.find((c) => c.id === activeCategoryId);
    itemsToDisplay = matchedCategory ? matchedCategory.items : [];
  } else {
    itemsToDisplay = categories.flatMap((c) => c.items);
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    itemsToDisplay = itemsToDisplay.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.shortCode && item.shortCode.toLowerCase().includes(q)) ||
        (item.barcode && item.barcode.toLowerCase().includes(q))
    );
  }

  const handleItemClick = (item: any) => {
    if (item.variants && item.variants.length > 0) {
      setVariantModalItem(item);
    } else {
      addItem({
        menuItemId: item.id,
        itemName: item.name,
        hsnCode: item.hsnCode,
        unitPrice: Number(item.basePrice),
        taxRate: Number(item.taxRate),
      });
    }
  };

  const handleSelectVariant = (variant: any) => {
    if (!variantModalItem) return;
    addItem({
      menuItemId: variantModalItem.id,
      itemName: variantModalItem.name,
      variantId: variant.id,
      variantName: variant.name,
      hsnCode: variantModalItem.hsnCode,
      unitPrice: Number(variant.price),
      taxRate: Number(variantModalItem.taxRate),
    });
    setVariantModalItem(null);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 dark:bg-slate-900 overflow-hidden transition-colors">
      {/* Search Bar */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center space-x-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            id="pos-item-search"
            type="text"
            placeholder="Search items by name or shortcode... (Press F2 to focus)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 pl-9 pr-4 py-2 rounded-lg text-sm border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Items Grid */}
      <div className="flex-1 p-3 overflow-y-auto">
        {itemsToDisplay.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500">
            <p className="text-sm">No items found matching your filter</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {itemsToDisplay.map((item) => {
              const hasVariants = item.variants && item.variants.length > 0;
              return (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className="bg-white hover:bg-slate-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 active:scale-[0.98] border border-slate-200 dark:border-slate-700/70 hover:border-brand-500/70 dark:hover:border-brand-500/50 rounded-xl p-3 flex flex-col justify-between text-left transition-all h-28 shadow-sm group select-none relative overflow-hidden"
                >
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono mb-1">
                      <span>{item.shortCode || 'ITEM'}</span>
                      <span className="bg-slate-100 dark:bg-slate-700/80 px-1 py-0.5 rounded text-[9px] text-slate-600 dark:text-slate-300">
                        GST {item.taxRate}%
                      </span>
                    </div>
                    <h4 className="font-semibold text-xs text-slate-800 dark:text-slate-100 line-clamp-2 leading-tight group-hover:text-brand-600 dark:group-hover:text-brand-300 transition-colors">
                      {item.name}
                    </h4>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{Number(item.basePrice).toFixed(0)}
                    </span>
                    <span className="p-1 rounded-md bg-slate-100 dark:bg-slate-700 group-hover:bg-brand-600 text-slate-700 dark:text-slate-200 group-hover:text-white transition-colors">
                      {hasVariants ? <Layers size={13} /> : <Plus size={13} />}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Variant Selection Modal */}
      {variantModalItem && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-sm p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">{variantModalItem.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Select portion or variant</p>
              </div>
              <button
                onClick={() => setVariantModalItem(null)}
                className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2">
              {variantModalItem.variants.map((variant: any) => (
                <button
                  key={variant.id}
                  onClick={() => handleSelectVariant(variant)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 hover:bg-brand-600 dark:hover:bg-brand-600 text-slate-800 dark:text-slate-200 hover:text-white transition-all text-left border border-slate-200 dark:border-slate-600/40 group"
                >
                  <span className="font-medium text-xs">{variant.name}</span>
                  <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400 group-hover:text-white">
                    ₹{Number(variant.price).toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
