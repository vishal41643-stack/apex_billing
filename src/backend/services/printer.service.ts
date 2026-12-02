import net from 'net';
import { InvoiceService } from './invoice.service.js';
import { prisma } from '../config/database.js';
import { AppError } from '../middlewares/errorHandler.js';
import { logger } from '../config/logger.js';

// ESC/POS Command Byte Constants
const ESC = '\x1B';
const GS = '\x1D';

export class PrinterService {
  /**
   * Formats a complete ESC/POS raw byte string for standard 80mm/58mm thermal printers.
   */
  static formatThermalReceipt(invoice: any, isDuplicate = false): Buffer {
    let receipt = '';

    // Initialize printer
    receipt += `${ESC}@`;

    // Center alignment
    receipt += `${ESC}a\x01`;

    // Double-height & Bold Restaurant Header
    receipt += `${ESC}E\x01`; // Bold ON
    receipt += `${ESC}!\x10`; // Double Height
    receipt += `${invoice.branch.restaurant.tradeName.toUpperCase()}\n`;
    receipt += `${ESC}!\x00`; // Normal size
    receipt += `${invoice.branch.address}\n`;
    receipt += `Phone: ${invoice.branch.phone}\n`;
    if (invoice.branch.gstinOverride || invoice.branch.restaurant.gstin) {
      receipt += `GSTIN: ${invoice.branch.gstinOverride || invoice.branch.restaurant.gstin}\n`;
    }
    if (invoice.branch.fssaiNumber) {
      receipt += `FSSAI Lic: ${invoice.branch.fssaiNumber}\n`;
    }

    if (isDuplicate) {
      receipt += `\n*** DUPLICATE INVOICE (Reprint #${invoice.reprintCount}) ***\n`;
    }

    receipt += '------------------------------------------------\n';

    // Left alignment for invoice meta
    receipt += `${ESC}a\x00`;
    receipt += `Invoice No: ${invoice.invoiceNumber}\n`;
    receipt += `Date: ${new Date(invoice.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}\n`;
    receipt += `Cashier: ${invoice.cashier?.fullName || 'Counter'}\n`;
    receipt += `Order Type: ${invoice.orderType}${invoice.tableOrTokenLabel ? ` | ${invoice.tableOrTokenLabel}` : ''}\n`;
    if (invoice.customer) {
      receipt += `Customer: ${invoice.customer.name || 'Walk-in'} (${invoice.customer.phone})\n`;
    }

    receipt += '================================================\n';
    receipt += 'Item                       Qty   Price    Total \n';
    receipt += '------------------------------------------------\n';

    // Print Line Items
    for (const item of invoice.lineItems) {
      const name = (item.itemNameSnapshot + (item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : '')).slice(0, 24).padEnd(25, ' ');
      const qty = String(Number(item.quantity)).padStart(4, ' ');
      const rate = Number(item.unitPriceSnapshot).toFixed(2).padStart(8, ' ');
      const total = Number(item.lineTotal).toFixed(2).padStart(9, ' ');
      receipt += `${name}${qty}${rate}${total}\n`;
    }

    receipt += '------------------------------------------------\n';

    // Financial Totals (Right-aligned numbers)
    const padTotal = (label: string, amount: string) => {
      const spaces = 48 - label.length - amount.length;
      return `${label}${' '.repeat(Math.max(1, spaces))}${amount}\n`;
    };

    receipt += padTotal('Subtotal:', `Rs. ${Number(invoice.subtotalAmount).toFixed(2)}`);
    if (Number(invoice.discountAmount) > 0) {
      receipt += padTotal('Discount:', `- Rs. ${Number(invoice.discountAmount).toFixed(2)}`);
    }
    if (Number(invoice.cgstAmount) > 0) {
      receipt += padTotal('CGST (Output):', `Rs. ${Number(invoice.cgstAmount).toFixed(2)}`);
    }
    if (Number(invoice.sgstAmount) > 0) {
      receipt += padTotal('SGST (Output):', `Rs. ${Number(invoice.sgstAmount).toFixed(2)}`);
    }
    if (Number(invoice.igstAmount) > 0) {
      receipt += padTotal('IGST (Output):', `Rs. ${Number(invoice.igstAmount).toFixed(2)}`);
    }
    if (Number(invoice.roundOffAmount) !== 0) {
      receipt += padTotal('Round-off:', `Rs. ${Number(invoice.roundOffAmount).toFixed(2)}`);
    }

    receipt += '================================================\n';

    // Grand Total (Bold Double Height)
    receipt += `${ESC}E\x01`; // Bold ON
    receipt += `${ESC}!\x10`; // Double Height
    receipt += padTotal('NET PAYABLE:', `Rs. ${Number(invoice.finalTotalAmount).toFixed(2)}`);
    receipt += `${ESC}!\x00`; // Normal size
    receipt += `${ESC}E\x00`; // Bold OFF

    receipt += '------------------------------------------------\n';

    // Payment Summary
    if (invoice.allocations && invoice.allocations.length > 0) {
      receipt += 'PAYMENTS:\n';
      for (const a of invoice.allocations) {
        receipt += `  ${a.payment.paymentMethod}: Rs. ${Number(a.amount).toFixed(2)}${a.payment.transactionReference ? ` (Ref: ${a.payment.transactionReference})` : ''}\n`;
      }
    }

    // Center alignment for footer
    receipt += `${ESC}a\x01`;
    receipt += '\nThank You for Dining With Us!\nPlease Visit Again!\n\n';

    // Feed lines
    receipt += '\n\n\n';

    // Partial Cut Command
    receipt += `${GS}V\x42\x00`;

    return Buffer.from(receipt, 'binary');
  }

  /**
   * Cash drawer kick command (pulse pin 2)
   */
  static getDrawerKickCommand(): Buffer {
    return Buffer.from([0x1b, 0x70, 0x00, 0x19, 0xfa]);
  }

  /**
   * Sends raw buffer to a network thermal printer over direct TCP socket (port 9100).
   */
  static async printToNetwork(host: string, port = 9100, buffer: Buffer, timeoutMs = 4000): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const client = new net.Socket();
      client.setTimeout(timeoutMs);

      client.connect(port, host, () => {
        client.write(buffer, () => {
          client.end();
          resolve(true);
        });
      });

      client.on('timeout', () => {
        client.destroy();
        reject(new AppError(`Printer connection timed out (${host}:${port})`, 504));
      });

      client.on('error', (err) => {
        client.destroy();
        logger.warn({ host, port, error: err.message }, 'Thermal printer connection error');
        reject(new AppError(`Unable to connect to printer at ${host}:${port}. Please verify printer power and cable.`, 502));
      });
    });
  }

  /**
   * High-level print invoice trigger with audit and reprint counter increment.
   */
  static async printInvoice(invoiceId: string, isReprint = false) {
    const invoice = await InvoiceService.getInvoiceById(invoiceId);

    if (isReprint) {
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { reprintCount: { increment: 1 } },
      });
    }

    const receiptBuffer = this.formatThermalReceipt(invoice, isReprint);

    // If a default network printer is configured for the terminal, attempt network print
    const printerTarget = invoice.terminal?.defaultPrinter;
    if (printerTarget && printerTarget.includes(':')) {
      const [host, portStr] = printerTarget.split(':');
      try {
        await this.printToNetwork(host, parseInt(portStr, 10), receiptBuffer);
      } catch (err: any) {
        logger.warn({ err: err.message }, 'Network print failed; returning raw receipt buffer for local spooling');
      }
    }

    return {
      success: true,
      invoiceNumber: invoice.invoiceNumber,
      rawReceiptBase64: receiptBuffer.toString('base64'),
    };
  }
}
