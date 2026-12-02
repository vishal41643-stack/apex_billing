import { describe, it, expect } from 'vitest';
import { calculateInvoice, roundTo2 } from '../src/shared/gst.js';

describe('GST Calculation Engine', () => {
  it('calculates standard 5% intra-state GST (2.5% CGST + 2.5% SGST) correctly', () => {
    const result = calculateInvoice({
      items: [
        {
          itemName: 'Veg Burger',
          quantity: 2,
          unitPrice: 100, // Gross: 200
          taxRate: 5,
        },
      ],
      isInterState: false,
    });

    expect(result.subtotalAmount).toBe(200);
    expect(result.totalDiscountAmount).toBe(0);
    expect(result.taxableAmount).toBe(200);
    expect(result.totalCgst).toBe(5); // 2.5% of 200
    expect(result.totalSgst).toBe(5); // 2.5% of 200
    expect(result.totalIgst).toBe(0);
    expect(result.totalTax).toBe(10);
    expect(result.finalTotalAmount).toBe(210);
    expect(result.roundOffAmount).toBe(0);
  });

  it('calculates 18% inter-state IGST correctly', () => {
    const result = calculateInvoice({
      items: [
        {
          itemName: 'Special Packed Beverage',
          quantity: 1,
          unitPrice: 150,
          taxRate: 18,
        },
      ],
      isInterState: true,
    });

    expect(result.subtotalAmount).toBe(150);
    expect(result.taxableAmount).toBe(150);
    expect(result.totalCgst).toBe(0);
    expect(result.totalSgst).toBe(0);
    expect(result.totalIgst).toBe(27); // 18% of 150 = 27
    expect(result.finalTotalAmount).toBe(177);
  });

  it('applies item-level discount and proportional bill-level discount accurately', () => {
    const result = calculateInvoice({
      items: [
        {
          itemName: 'Paneer Pizza',
          quantity: 1,
          unitPrice: 300,
          discountAmount: 20, // After item discount: 280
          taxRate: 5,
        },
        {
          itemName: 'Garlic Bread',
          quantity: 1,
          unitPrice: 120, // After item discount: 120
          taxRate: 5,
        },
      ],
      billDiscountType: 'FLAT',
      billDiscountValue: 40, // 40 flat discount on total (280 + 120 = 400)
    });

    expect(result.subtotalAmount).toBe(420);
    expect(result.totalItemDiscount).toBe(20);
    expect(result.billDiscountAmount).toBe(40);
    expect(result.totalDiscountAmount).toBe(60);
    expect(result.taxableAmount).toBe(360); // 420 - 60 = 360
    expect(result.totalCgst).toBe(9); // 2.5% of 360 = 9
    expect(result.totalSgst).toBe(9); // 2.5% of 360 = 9
    expect(result.finalTotalAmount).toBe(378);
  });

  it('handles mathematical rounding correctly to nearest rupee', () => {
    const result = calculateInvoice({
      items: [
        {
          itemName: 'Tea',
          quantity: 1,
          unitPrice: 33.33,
          taxRate: 5,
        },
      ],
    });

    // 33.33 * 5% tax = 1.6665 -> CGST 0.83, SGST 0.83 = 1.66 total tax
    // rawTotal = 33.33 + 1.66 = 34.99
    // finalTotalAmount = 35.00
    // roundOff = +0.01
    expect(result.taxableAmount).toBe(33.33);
    expect(result.totalTax).toBe(1.66);
    expect(result.rawTotal).toBe(34.99);
    expect(result.finalTotalAmount).toBe(35);
    expect(result.roundOffAmount).toBe(0.01);
  });

  it('consolidates multi-tax GSTR-1 breakdowns accurately', () => {
    const result = calculateInvoice({
      items: [
        {
          itemName: 'Sandwich',
          quantity: 1,
          unitPrice: 100,
          taxRate: 5,
        },
        {
          itemName: 'Ice Cream',
          quantity: 1,
          unitPrice: 100,
          taxRate: 18,
        },
      ],
    });

    expect(result.taxBreakdowns.length).toBe(2);

    const slab5 = result.taxBreakdowns.find((b) => b.taxRate === 5);
    const slab18 = result.taxBreakdowns.find((b) => b.taxRate === 18);

    expect(slab5).toBeDefined();
    expect(slab5?.taxableAmount).toBe(100);
    expect(slab5?.cgstAmount).toBe(2.5);
    expect(slab5?.sgstAmount).toBe(2.5);

    expect(slab18).toBeDefined();
    expect(slab18?.taxableAmount).toBe(100);
    expect(slab18?.cgstAmount).toBe(9);
    expect(slab18?.sgstAmount).toBe(9);

    expect(result.finalTotalAmount).toBe(223); // 100 + 5 + 100 + 18 = 223
  });
});
