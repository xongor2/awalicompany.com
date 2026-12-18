import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import type { ShoppingOrderDetails } from '../../DataBase/models.ts';

const navy = [21, 26, 70] as const;
const orange = [233, 101, 12] as const;
const muted = [90, 100, 120] as const;
const line = [224, 228, 237] as const;
const pale = [248, 249, 252] as const;
const green = [4, 114, 82] as const;
const greenBg = [228, 247, 239] as const;

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Mogadishu',
});

export async function createPaymentReceiptPdf(order: ShoppingOrderDetails, paidAt: Date): Promise<Buffer> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const logo = new Uint8Array(await readFile(path.join(process.cwd(), 'FrontEnd', 'public', 'images', 'avatars', 'Logo-light.png')));
  const logoSize = doc.getImageProperties(logo);
  const reference = order.id.slice(0, 8).toUpperCase();
  const receiptNumber = `AW-RCPT-${order.id.toUpperCase()}`;
  doc.setProperties({ title: `Payment receipt ${receiptNumber}`, author: 'AW Ali Company' });

  const margin = 17;
  const right = 193;
  const width = right - margin;

  function text(value: string | string[], x: number, y: number, options: {
    size?: number; color?: readonly [number, number, number]; bold?: boolean; align?: 'left' | 'right' | 'center';
  } = {}) {
    const { size = 10, color = navy, bold = false, align = 'left' } = options;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(value, x, y, { align, lineHeightFactor: 1.15 });
  }

  function rule(y: number) {
    doc.setDrawColor(...line);
    doc.setLineWidth(0.3);
    doc.line(margin, y, right, y);
  }

  function drawHeader() {
    doc.setFillColor(...orange);
    doc.rect(0, 0, 210, 3, 'F');
    doc.addImage(logo, 'PNG', margin, 15, 58, 58 * logoSize.height / logoSize.width, 'company-logo');
    text('AW Ali Company', right, 19, { bold: true, align: 'right' });
    text(['Mogadishu, Somalia', '+252 61 3295050', 'info@awalicompany.com'], right, 25,
      { size: 9, color: muted, align: 'right' });
    rule(42);
    text('PAYMENT RECEIPT', margin, 56, { size: 23, bold: true });
    text(receiptNumber, margin, 63, { size: 9, color: muted });
    doc.setFillColor(...greenBg);
    doc.roundedRect(right - 25, 48, 25, 11, 3, 3, 'F');
    text('PAID', right - 12.5, 55, { size: 11, bold: true, color: green, align: 'center' });
  }

  function tableHeader(y: number) {
    doc.setFillColor(...navy);
    doc.rect(margin, y, width, 12, 'F');
    const header = { size: 9, bold: true, color: [255, 255, 255] as const };
    text('PRODUCT', margin + 4, y + 7.5, header);
    text('QTY', 119, y + 7.5, { ...header, align: 'right' });
    text('UNIT PRICE', 155, y + 7.5, { ...header, align: 'right' });
    text('AMOUNT', right - 4, y + 7.5, { ...header, align: 'right' });
    return y + 12;
  }

  drawHeader();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const nameLines = doc.splitTextToSize(order.customerName, 76) as string[];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const emailLines = doc.splitTextToSize(order.customerEmail ?? '', 76) as string[];
  const customerHeight = Math.max(38, 22 + nameLines.length * 4.5 + emailLines.length * 4);
  doc.setFillColor(...pale);
  doc.roundedRect(margin, 72, width, customerHeight, 3, 3, 'F');
  const label = { size: 8.5, color: muted, bold: true };
  text('BILLED TO', margin + 5, 81, label);
  text(nameLines, margin + 5, 87, { size: 11, bold: true });
  text(emailLines, margin + 5, 87 + nameLines.length * 4.5 + 2, { size: 9, color: muted });
  text('ORDER NO.', 106, 81, label);
  text(`#${reference}`, 106, 87, { bold: true });
  text('DATE PAID', right - 5, 81, { ...label, align: 'right' });
  text(dateFormat.format(paidAt), right - 5, 87, { align: 'right' });
  text('PAYMENT METHOD', right - 5, 96, { ...label, align: 'right' });
  text(order.checkout?.provider ?? 'Recorded payment', right - 5, 102, { align: 'right' });

  let y = 72 + customerHeight + 14;
  text('Purchase details', margin, y, { size: 13, bold: true });
  y = tableHeader(y + 6);

  for (const item of order.items) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const productLines = doc.splitTextToSize(item.productName, 76) as string[];
    const rowHeight = Math.max(18, 8 + productLines.length * 4.2);
    if (y + rowHeight > 260) {
      doc.addPage();
      drawHeader();
      y = tableHeader(72);
    }
    const rowTop = y + 7;
    text(productLines, margin + 4, rowTop, { bold: true });
    text(String(item.quantity), 119, rowTop, { align: 'right', size: 9 });
    text(money.format(item.unitPrice), 155, rowTop, { align: 'right', size: 9 });
    const lineTotal = Math.round(item.unitPrice * 100) * item.quantity / 100;
    text(money.format(lineTotal), right - 4, rowTop, { align: 'right', size: 9 });
    y += rowHeight;
    rule(y);
  }

  if (y + 79 > 270) {
    doc.addPage();
    drawHeader();
    y = 72;
  }
  text('Subtotal', 106, y + 10, { color: muted });
  text(money.format(order.total), right - 4, y + 10, { align: 'right' });
  doc.setFillColor(...greenBg);
  doc.roundedRect(102, y + 16, right - 102, 24, 2.5, 2.5, 'F');
  text('TOTAL PAID', 107, y + 24, { size: 9, bold: true, color: green });
  text(money.format(order.total), right - 5, y + 34, { size: 19, bold: true, color: green, align: 'right' });
  text('Balance due', 107, y + 48, { color: muted });
  text('$0.00', right - 4, y + 48, { bold: true, align: 'right' });
  rule(y + 59);
  text('Thank you for shopping with AW Ali Company!', margin, y + 68, { size: 12, bold: true });
  text('For questions about your receipt, contact info@awalicompany.com.', margin, y + 75, { size: 9, color: muted });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    rule(277);
    text('awalicompany.com', margin, 284, { size: 9, color: muted });
    text(`Page ${page} of ${pageCount}`, right, 284, { size: 9, color: muted, align: 'right' });
  }
  return Buffer.from(doc.output('arraybuffer'));
}
