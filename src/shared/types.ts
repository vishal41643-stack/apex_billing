/**
 * ApexBilling - Shared Domain Types and Enums
 */

export type RoleType = 'ADMIN' | 'MANAGER' | 'CASHIER';

export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';

export type InvoiceStatus = 'DRAFT' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';

export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'CREDIT';

export type PaymentStatus = 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';

export type ShiftStatus = 'OPEN' | 'CLOSED';

export type CashMovementType = 'PAY_IN' | 'PAY_OUT';

export type DiscountType = 'PERCENT' | 'FLAT';

export interface UserSessionPayload {
  userId: string;
  username: string;
  fullName: string;
  role: RoleType;
  branchId: string;
  branchName: string;
  terminalId?: string;
  terminalCode?: string;
  permissions: string[];
}

export interface GSTBreakdownItem {
  taxRate: number; // e.g. 5, 12, 18
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
}

export interface InvoiceCalculationInput {
  items: {
    menuItemId?: string;
    itemName: string;
    variantName?: string;
    hsnCode?: string;
    quantity: number;
    unitPrice: number;
    discountAmount?: number;
    taxRate: number; // e.g. 5.0 for 5%
  }[];
  isInterState?: boolean; // true for IGST, false for CGST + SGST
  billDiscountType?: DiscountType;
  billDiscountValue?: number; // percent or flat
  serviceChargePercent?: number; // e.g. 5%
}

export interface CalculatedLineItem {
  itemName: string;
  variantName?: string;
  hsnCode: string;
  quantity: number;
  unitPrice: number;
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  taxRate: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  lineTotal: number;
}

export interface InvoiceCalculationResult {
  lines: CalculatedLineItem[];
  subtotalAmount: number;
  totalItemDiscount: number;
  billDiscountAmount: number;
  totalDiscountAmount: number;
  taxableAmount: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  serviceChargeAmount: number;
  rawTotal: number;
  roundOffAmount: number;
  finalTotalAmount: number;
  taxBreakdowns: GSTBreakdownItem[];
}
