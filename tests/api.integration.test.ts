import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/backend/server.js';

describe('ApexBilling Backend API Integration Tests', () => {
  let adminToken = '';
  let cashierToken = '';
  let branchId = '';
  let terminalId = '';
  let createdInvoiceId = '';
  let shiftId = '';

  beforeAll(async () => {
    // Authenticate Admin
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      username: 'admin',
      password: 'Admin@123',
    });

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.success).toBe(true);
    adminToken = adminRes.body.data.tokens.accessToken;
    branchId = adminRes.body.data.user.branchId;

    // Authenticate Cashier with terminal
    const cashierRes = await request(app).post('/api/v1/auth/login').send({
      username: 'cashier1',
      password: 'Admin@123',
      terminalUuid: 'DEFAULT-COUNTER-HW-UUID-01',
    });

    expect(cashierRes.status).toBe(200);
    expect(cashierRes.body.success).toBe(true);
    cashierToken = cashierRes.body.data.tokens.accessToken;
    terminalId = cashierRes.body.data.user.terminal.id;
  });

  it('Health Check endpoint returns ONLINE status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ONLINE');
  });

  it('Rejects invalid login credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      username: 'admin',
      password: 'WrongPassword999',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('Fetches full menu catalog with categories and items', async () => {
    const res = await request(app)
      .get('/api/v1/menu/catalog')
      .set('Authorization', `Bearer ${cashierToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('Opens a Cash Register Shift for Cashier', async () => {
    // Check if shift is already open, if so close it first
    const currentRes = await request(app)
      .get('/api/v1/shifts/current')
      .set('Authorization', `Bearer ${cashierToken}`);

    if (currentRes.body.data) {
      await request(app)
        .post(`/api/v1/shifts/${currentRes.body.data.id}/close`)
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({ actualCashCounted: 1000 });
    }

    const res = await request(app)
      .post('/api/v1/shifts/open')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-terminal-id', terminalId)
      .send({
        openingFloat: 1500, // Rs. 1500 opening cash
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('OPEN');
    expect(Number(res.body.data.openingFloat)).toBe(1500);
    shiftId = res.body.data.id;
  });

  it('Creates a new Tax Invoice with Indian GST calculations', async () => {
    const res = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-terminal-id', terminalId)
      .send({
        orderType: 'TAKEAWAY',
        tableOrTokenLabel: 'Token #101',
        customerPhone: '9876500001',
        customerName: 'Rahul Sharma',
        items: [
          {
            itemName: 'Crispy Veg Supreme Burger',
            variantName: 'Regular',
            quantity: 2,
            unitPrice: 120, // 240
            taxRate: 5,
          },
          {
            itemName: 'Cold Coffee with Ice Cream',
            quantity: 1,
            unitPrice: 110, // 110
            taxRate: 5,
          },
        ],
        billDiscountType: 'PERCENT',
        billDiscountValue: 10, // 10% discount on (240 + 110 = 350) => Rs. 35 disc
        // Subtotal: 350, Discount: 35, Taxable: 315
        // CGST (2.5%): 7.88, SGST (2.5%): 7.88, Total Tax: 15.75
        // Raw Total: 330.75, Final Total: 331.00, Round-off: +0.25
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.invoiceNumber).toMatch(/^INV-\d{4}-\d{4}-\d{6}$/);
    expect(Number(res.body.data.subtotalAmount)).toBe(350);
    expect(Number(res.body.data.discountAmount)).toBe(35);
    expect(Number(res.body.data.taxableAmount)).toBe(315);
    expect(Number(res.body.data.finalTotalAmount)).toBe(331);
    expect(res.body.data.status).toBe('UNPAID');

    createdInvoiceId = res.body.data.id;
  });

  it('Generates a dynamic UPI Intent QR code for the invoice', async () => {
    const res = await request(app)
      .post('/api/v1/payments/dynamic-upi')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        invoiceNumber: 'INV-2026-2027-000001',
        amount: 331,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.upiUrl).toContain('upi://pay');
    expect(res.body.data.upiUrl).toContain('am=331.00');
    expect(res.body.data.qrCodeDataUrl).toContain('data:image/png;base64');
  });

  it('Settles the invoice with Cash Payment tender', async () => {
    const res = await request(app)
      .post('/api/v1/payments/settle')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-terminal-id', terminalId)
      .send({
        invoiceId: createdInvoiceId,
        cashTendered: 500, // Customer gave Rs. 500
        payments: [
          {
            paymentMethod: 'CASH',
            amount: 331,
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isFullyPaid).toBe(true);
    expect(res.body.data.changeDue).toBe(169); // 500 - 331 = 169
    expect(res.body.data.invoice.status).toBe('PAID');
  });

  it('Closes the Cash Shift and generates the final Z-Report', async () => {
    const res = await request(app)
      .post(`/api/v1/shifts/${shiftId}/close`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        actualCashCounted: 1831, // Expected: 1500 (float) + 331 (cash sale) = 1831
        closingNotes: 'Shift reconciled with zero discrepancy',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.shift.status).toBe('CLOSED');
    expect(res.body.data.summary.expectedCash).toBe(1831);
    expect(res.body.data.summary.actualCounted).toBe(1831);
    expect(res.body.data.summary.discrepancy).toBe(0);
  });

  it('Returns accurate real-time dashboard KPIs', async () => {
    const res = await request(app)
      .get('/api/v1/reports/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalInvoicesCount).toBeGreaterThan(0);
    expect(res.body.data.totalGrossSales).toBeGreaterThan(0);
    expect(res.body.data.collections.cash).toBeGreaterThan(0);
  });
});
