/**
 * ApexBilling - Indian GST Calculation Engine
 * High-precision financial arithmetic with standard 2-decimal rounding.
 */

import { InvoiceCalculationInput, InvoiceCalculationResult, CalculatedLineItem, GSTBreakdownItem } from './types.js';

export function roundTo2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function roundTo4(val: number): number {
  return Math.round((val + Number.EPSILON) * 10000) / 10000;
}

/**
 * Calculates a complete invoice with itemized Indian GST (CGST/SGST/IGST),
 * line-level discounts, bill-level discounts, service charges, and standard round-off.
 */
export function calculateInvoice(input: InvoiceCalculationInput): InvoiceCalculationResult {
  const isInterState = input.isInterState ?? false;
  let subtotalAmount = 0;
  let totalItemDiscount = 0;

  // Step 1: Compute gross and item discounts
  interface IntermediateLine {
    item: (typeof input.items)[0];
    gross: number;
    itemDisc: number;
    afterItemDisc: number;
  }

  const intermediateLines: IntermediateLine[] = input.items.map((item) => {
    const gross = roundTo2(item.quantity * item.unitPrice);
    const itemDisc = roundTo2(item.discountAmount ?? 0);
    const afterItemDisc = Math.max(0, roundTo2(gross - itemDisc));
    subtotalAmount = roundTo2(subtotalAmount + gross);
    totalItemDiscount = roundTo2(totalItemDiscount + itemDisc);
    return { item, gross, itemDisc, afterItemDisc };
  });

  // Step 2: Compute bill-level discount
  let billDiscountAmount = 0;
  const taxablePreBillDisc = intermediateLines.reduce((acc, l) => acc + l.afterItemDisc, 0);

  if (input.billDiscountType && input.billDiscountValue && input.billDiscountValue > 0) {
    if (input.billDiscountType === 'PERCENT') {
      billDiscountAmount = roundTo2((taxablePreBillDisc * input.billDiscountValue) / 100);
    } else {
      billDiscountAmount = Math.min(taxablePreBillDisc, roundTo2(input.billDiscountValue));
    }
  }

  const totalDiscountAmount = roundTo2(totalItemDiscount + billDiscountAmount);

  // Step 3: Proportionally distribute bill discount and compute line taxes
  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  let allocatedBillDiscountSoFar = 0;

  const lines: CalculatedLineItem[] = intermediateLines.map((line, idx) => {
    let lineBillDisc = 0;
    if (billDiscountAmount > 0 && taxablePreBillDisc > 0) {
      if (idx === intermediateLines.length - 1) {
        // Last line absorbs any 1-paisa distribution remainder
        lineBillDisc = roundTo2(billDiscountAmount - allocatedBillDiscountSoFar);
      } else {
        lineBillDisc = roundTo2((line.afterItemDisc / taxablePreBillDisc) * billDiscountAmount);
        allocatedBillDiscountSoFar = roundTo2(allocatedBillDiscountSoFar + lineBillDisc);
      }
    }

    const lineTotalDisc = roundTo2(line.itemDisc + lineBillDisc);
    const taxableAmount = Math.max(0, roundTo2(line.gross - lineTotalDisc));
    totalTaxable = roundTo2(totalTaxable + taxableAmount);

    const taxRate = line.item.taxRate;
    let cgstRate = 0;
    let cgstAmount = 0;
    let sgstRate = 0;
    let sgstAmount = 0;
    let igstRate = 0;
    let igstAmount = 0;

    if (isInterState) {
      igstRate = taxRate;
      igstAmount = roundTo2((taxableAmount * igstRate) / 100);
      totalIgst = roundTo2(totalIgst + igstAmount);
    } else {
      cgstRate = roundTo4(taxRate / 2);
      sgstRate = roundTo4(taxRate / 2);
      cgstAmount = roundTo2((taxableAmount * cgstRate) / 100);
      sgstAmount = roundTo2((taxableAmount * sgstRate) / 100);
      totalCgst = roundTo2(totalCgst + cgstAmount);
      totalSgst = roundTo2(totalSgst + sgstAmount);
    }

    const lineTotal = roundTo2(taxableAmount + cgstAmount + sgstAmount + igstAmount);

    return {
      itemName: line.item.itemName,
      variantName: line.item.variantName,
      hsnCode: line.item.hsnCode || '996331',
      quantity: line.item.quantity,
      unitPrice: line.item.unitPrice,
      grossAmount: line.gross,
      discountAmount: lineTotalDisc,
      taxableAmount,
      taxRate,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate,
      igstAmount,
      lineTotal,
    };
  });

  const totalTax = roundTo2(totalCgst + totalSgst + totalIgst);

  // Step 4: Optional Service Charge
  let serviceChargeAmount = 0;
  if (input.serviceChargePercent && input.serviceChargePercent > 0) {
    serviceChargeAmount = roundTo2((totalTaxable * input.serviceChargePercent) / 100);
  }

  // Step 5: Final total & Mathematical Round-off
  const rawTotal = roundTo2(totalTaxable + totalTax + serviceChargeAmount);
  const finalTotalAmount = Math.round(rawTotal); // Standard Round to Nearest Rupee
  const roundOffAmount = roundTo2(finalTotalAmount - rawTotal);

  // Step 6: Consolidate GSTR-1 Tax Rate Breakdowns
  const breakdownMap = new Map<number, GSTBreakdownItem>();

  for (const l of lines) {
    const existing = breakdownMap.get(l.taxRate) || {
      taxRate: l.taxRate,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTax: 0,
    };

    existing.taxableAmount = roundTo2(existing.taxableAmount + l.taxableAmount);
    existing.cgstAmount = roundTo2(existing.cgstAmount + l.cgstAmount);
    existing.sgstAmount = roundTo2(existing.sgstAmount + l.sgstAmount);
    existing.igstAmount = roundTo2(existing.igstAmount + l.igstAmount);
    existing.totalTax = roundTo2(existing.cgstAmount + existing.sgstAmount + existing.igstAmount);

    breakdownMap.set(l.taxRate, existing);
  }

  return {
    lines,
    subtotalAmount,
    totalItemDiscount,
    billDiscountAmount,
    totalDiscountAmount,
    taxableAmount: totalTaxable,
    totalCgst,
    totalSgst,
    totalIgst,
    totalTax,
    serviceChargeAmount,
    rawTotal,
    roundOffAmount,
    finalTotalAmount,
    taxBreakdowns: Array.from(breakdownMap.values()),
  };
}
