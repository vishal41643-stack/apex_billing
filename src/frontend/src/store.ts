import { create } from 'zustand';
import { calculateInvoice } from '../../shared/gst.js';
import { OrderType, DiscountType, InvoiceCalculationResult } from '../../shared/types.js';

export interface CartItem {
  id: string; // unique cart line id (menuItemId + variantId)
  menuItemId: string;
  itemName: string;
  variantId?: string;
  variantName?: string;
  hsnCode?: string;
  unitPrice: number;
  quantity: number;
  discountAmount: number;
  taxRate: number;
  notes?: string;
}

export type ThemeMode = 'dark' | 'light';

const getInitialTheme = (): ThemeMode => {
  if (typeof window === 'undefined') return 'dark';
  const saved = localStorage.getItem('apex_theme');
  const theme: ThemeMode = saved === 'light' ? 'light' : 'dark';
  document.documentElement.classList.toggle('dark', theme === 'dark');
  return theme;
};

interface PosState {
  // Theme State
  theme: ThemeMode;
  toggleTheme: () => void;

  // Active Cart State
  orderType: OrderType;
  tableOrTokenLabel: string;
  customerPhone: string;
  customerName: string;
  cart: CartItem[];
  billDiscountType: DiscountType;
  billDiscountValue: number;
  
  // UI Selection State
  activeCategoryId: string | null;
  searchQuery: string;
  selectedCategoryName: string;
  
  // Modals & Panels
  isPaymentModalOpen: boolean;
  isShiftModalOpen: boolean;
  isReportsModalOpen: boolean;
  isSupervisorModalOpen: boolean;
  supervisorAction: string | null;
  supervisorCallback: ((token: string) => void) | null;
  
  // User & Terminal
  user: any | null;
  shift: any | null;
  
  // Actions
  setOrderType: (type: OrderType) => void;
  setTableOrTokenLabel: (val: string) => void;
  setCustomer: (phone: string, name?: string) => void;
  setActiveCategory: (id: string | null, name?: string) => void;
  setSearchQuery: (query: string) => void;
  
  addItem: (item: {
    menuItemId: string;
    itemName: string;
    variantId?: string;
    variantName?: string;
    hsnCode?: string;
    unitPrice: number;
    taxRate: number;
  }) => void;
  
  updateQuantity: (id: string, delta: number) => void;
  setItemDiscount: (id: string, discountAmount: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  
  setBillDiscount: (type: DiscountType, value: number) => void;
  
  setPaymentModalOpen: (open: boolean) => void;
  setShiftModalOpen: (open: boolean) => void;
  setReportsModalOpen: (open: boolean) => void;
  requestSupervisorOverride: (action: string, callback: (token: string) => void) => void;
  closeSupervisorModal: () => void;
  
  setUser: (user: any | null) => void;
  setShift: (shift: any | null) => void;
  
  getCalculations: () => InvoiceCalculationResult;
}

export const usePosStore = create<PosState>((set, get) => ({
  theme: getInitialTheme(),
  toggleTheme: () => {
    const nextTheme: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('apex_theme', nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    set({ theme: nextTheme });
  },

  orderType: 'TAKEAWAY',
  tableOrTokenLabel: '',
  customerPhone: '',
  customerName: '',
  cart: [],
  billDiscountType: 'PERCENT',
  billDiscountValue: 0,
  
  activeCategoryId: null,
  selectedCategoryName: 'All Items',
  searchQuery: '',
  
  isPaymentModalOpen: false,
  isShiftModalOpen: false,
  isReportsModalOpen: false,
  isSupervisorModalOpen: false,
  supervisorAction: null,
  supervisorCallback: null,
  
  user: null,
  shift: null,

  setOrderType: (orderType) => set({ orderType }),
  setTableOrTokenLabel: (tableOrTokenLabel) => set({ tableOrTokenLabel }),
  setCustomer: (customerPhone, customerName = '') => set({ customerPhone, customerName }),
  setActiveCategory: (activeCategoryId, selectedCategoryName = 'All Items') =>
    set({ activeCategoryId, selectedCategoryName }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  addItem: (item) => {
    const { cart } = get();
    const lineId = `${item.menuItemId}-${item.variantId || 'base'}`;
    const existingIndex = cart.findIndex((i) => i.id === lineId);

    if (existingIndex > -1) {
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      set({ cart: updated });
    } else {
      set({
        cart: [
          ...cart,
          {
            id: lineId,
            menuItemId: item.menuItemId,
            itemName: item.itemName,
            variantId: item.variantId,
            variantName: item.variantName,
            hsnCode: item.hsnCode || '996331',
            unitPrice: item.unitPrice,
            quantity: 1,
            discountAmount: 0,
            taxRate: item.taxRate,
          },
        ],
      });
    }
  },

  updateQuantity: (id, delta) => {
    const { cart } = get();
    const updated = cart
      .map((item) => {
        if (item.id === id) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      })
      .filter(Boolean) as CartItem[];
    set({ cart: updated });
  },

  setItemDiscount: (id, discountAmount) => {
    const { cart } = get();
    const updated = cart.map((item) => (item.id === id ? { ...item, discountAmount } : item));
    set({ cart: updated });
  },

  removeItem: (id) => {
    const { cart } = get();
    set({ cart: cart.filter((i) => i.id !== id) });
  },

  clearCart: () =>
    set({
      cart: [],
      tableOrTokenLabel: '',
      customerPhone: '',
      customerName: '',
      billDiscountValue: 0,
    }),

  setBillDiscount: (billDiscountType, billDiscountValue) => set({ billDiscountType, billDiscountValue }),

  setPaymentModalOpen: (isPaymentModalOpen) => set({ isPaymentModalOpen }),
  setShiftModalOpen: (isShiftModalOpen) => set({ isShiftModalOpen }),
  setReportsModalOpen: (isReportsModalOpen) => set({ isReportsModalOpen }),

  requestSupervisorOverride: (supervisorAction, supervisorCallback) =>
    set({ isSupervisorModalOpen: true, supervisorAction, supervisorCallback }),
  closeSupervisorModal: () =>
    set({ isSupervisorModalOpen: false, supervisorAction: null, supervisorCallback: null }),

  setUser: (user) => set({ user }),
  setShift: (shift) => set({ shift }),

  getCalculations: () => {
    const { cart, billDiscountType, billDiscountValue } = get();
    return calculateInvoice({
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
  },
}));
