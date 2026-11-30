import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { LanguageCode, SmartInvoiceRecord } from '../../shared/types.ts';
import {
  ensureDocumentDirs,
  formatPdfCurrency,
  pickIndicFont,
  registerCropConnectPdfFonts,
} from './pdfFonts.ts';

const DELIVERY_TEXT: Record<SmartInvoiceRecord['pickupOrDelivery'], string> = {
  farm_pickup: 'Buyer Farm Pickup',
  market_delivery: 'Farmer Market Delivery',
  shared_transport: 'Shared Transport',
};

const LOCALIZED_BANNER: Record<LanguageCode, { title: string; note: string }> = {
  'kn-IN': {
    title: 'CropConnect ಸ್ಮಾರ್ಟ್ ಇನ್‌ವಾಯ್ಸ್ — ಬೆಳೆ ಮಾರಾಟ ರಶೀದಿ',
    note: 'ಈ ಬಿಲ್ ರೈತ ಮತ್ತು ಖರೀದಿದಾರರ ನಡುವೆ ದೃಢಪಟ್ಟ ಮಾರಾಟದ ಅಧಿಕೃತ ದಾಖಲೆಯಾಗಿದೆ.',
  },
  'hi-IN': {
    title: 'CropConnect स्मार्ट इनवॉइस — फसल बिक्री रसीद',
    note: 'यह बिल किसान और खरीदार के बीच पक्के हुए सौदे का आधिकारिक रिकॉर्ड है।',
  },
  'en-IN': {
    title: 'CropConnect Smart Invoice — Agricultural Trade Receipt',
    note: 'Verified commercial trade summary generated automatically by CropConnect upon deal finalization.',
  },
};

export async function renderSmartInvoicePdf(
  invoice: SmartInvoiceRecord,
  language: LanguageCode = 'en-IN',
  targetFilePath?: string
): Promise<{ filePath: string; buffer: Buffer }> {
  const { invoicesDir } = ensureDocumentDirs();
  const safeName = `${invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}-v${invoice.version}.pdf`;
  const filePath = targetFilePath ?? path.resolve(invoicesDir, safeName);

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `CropConnect Smart Invoice ${invoice.invoiceNumber}`,
        Author: 'CropConnect Agricultural Marketplace',
        Subject: `Trade Invoice for ${invoice.cropName} (${invoice.transactionCode})`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fonts = registerCropConnectPdfFonts(doc);
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const left = doc.page.margins.left;

    // Top Brand Header Band
    doc.rect(left, 42, pageWidth, 72).fill('#065F46');
    doc
      .fillColor('#FFFFFF')
      .font(fonts.bold)
      .fontSize(22)
      .text('CropConnect', left + 18, 56);
    doc
      .fillColor('#D1FAE5')
      .font(fonts.regular)
      .fontSize(10)
      .text('Direct Agricultural Marketplace · Smart Invoice', left + 18, 84);

    doc
      .fillColor('#FFFFFF')
      .font(fonts.bold)
      .fontSize(13)
      .text('SMART INVOICE', left + pageWidth - 190, 56, { width: 172, align: 'right' });
    doc
      .fillColor('#ECFDF5')
      .font(fonts.regular)
      .fontSize(9.5)
      .text(invoice.invoiceNumber, left + pageWidth - 190, 75, { width: 172, align: 'right' });
    doc
      .fillColor('#A7F3D0')
      .font(fonts.regular)
      .fontSize(8.5)
      .text('Commercial Receipt (Non-GST)', left + pageWidth - 190, 91, {
        width: 172,
        align: 'right',
      });

    // Localized Banner Line (Kannada / Hindi / English)
    let y = 128;
    const banner = LOCALIZED_BANNER[language] ?? LOCALIZED_BANNER['en-IN'];
    doc.rect(left, y, pageWidth, 42).fill('#ECFDF5');
    doc.fillColor('#064E3B').font(pickIndicFont(fonts, language)).fontSize(11).text(
      banner.title,
      left + 12,
      y + 8,
      { width: pageWidth - 24 }
    );
    doc.fillColor('#334155').font(pickIndicFont(fonts, language)).fontSize(9).text(
      banner.note,
      left + 12,
      y + 24,
      { width: pageWidth - 24 }
    );

    // Invoice Metadata Row
    y += 56;
    doc.strokeColor('#E2E8F0').lineWidth(1).moveTo(left, y).lineTo(left + pageWidth, y).stroke();
    y += 12;

    const metaColWidth = pageWidth / 4;
    const metaFields: Array<[string, string]> = [
      ['INVOICE NUMBER', invoice.invoiceNumber],
      ['TRANSACTION ID', invoice.transactionCode],
      ['INVOICE DATE', invoice.generatedAt.slice(0, 10)],
      ['PAYMENT STATUS', invoice.paymentStatus.toUpperCase()],
    ];
    metaFields.forEach(([label, val], i) => {
      const x = left + i * metaColWidth;
      doc.fillColor('#64748B').font(fonts.bold).fontSize(8).text(label, x, y, {
        width: metaColWidth - 8,
      });
      const valColor =
        label === 'PAYMENT STATUS'
          ? invoice.paymentStatus === 'paid'
            ? '#15803D'
            : invoice.paymentStatus === 'failed'
              ? '#B91C1C'
              : '#B45309'
          : '#0F172A';
      doc.fillColor(valColor).font(fonts.bold).fontSize(10).text(val, x, y + 13, {
        width: metaColWidth - 8,
      });
    });

    y += 40;
    doc.strokeColor('#E2E8F0').lineWidth(1).moveTo(left, y).lineTo(left + pageWidth, y).stroke();

    // Farmer & Buyer Details Two-Column Block
    y += 16;
    const halfW = (pageWidth - 18) / 2;

    doc.rect(left, y, halfW, 96).strokeColor('#CBD5E1').lineWidth(1).stroke();
    doc.fillColor('#065F46').font(fonts.bold).fontSize(9).text('SELLER (FARMER)', left + 12, y + 10);
    doc.fillColor('#0F172A').font(fonts.bold).fontSize(11.5).text(invoice.farmerName, left + 12, y + 26, {
      width: halfW - 24,
    });
    doc
      .fillColor('#475569')
      .font(fonts.regular)
      .fontSize(9.5)
      .text(`Location: ${invoice.farmerLocation || 'Not specified'}`, left + 12, y + 46, {
        width: halfW - 24,
      })
      .text(
        `Contact: ${invoice.farmerContact || 'Verified CropConnect Account'}`,
        left + 12,
        y + 64,
        { width: halfW - 24 }
      );

    const rightCol = left + halfW + 18;
    doc.rect(rightCol, y, halfW, 96).strokeColor('#CBD5E1').lineWidth(1).stroke();
    doc
      .fillColor('#065F46')
      .font(fonts.bold)
      .fontSize(9)
      .text('BUYER', rightCol + 12, y + 10);
    doc
      .fillColor('#0F172A')
      .font(fonts.bold)
      .fontSize(11.5)
      .text(invoice.buyerBusinessName, rightCol + 12, y + 26, { width: halfW - 24 });
    doc
      .fillColor('#475569')
      .font(fonts.regular)
      .fontSize(9.5)
      .text(`Contact Person: ${invoice.buyerName}`, rightCol + 12, y + 46, { width: halfW - 24 })
      .text(`City: ${invoice.buyerCity || 'Not specified'}`, rightCol + 12, y + 64, {
        width: halfW - 24,
      });

    // Line Item Table
    y += 116;
    doc.rect(left, y, pageWidth, 26).fill('#F1F5F9');
    doc.fillColor('#334155').font(fonts.bold).fontSize(9);
    doc.text('CROP / COMMODITY', left + 10, y + 8, { width: 145 });
    doc.text('QUANTITY', left + 160, y + 8, { width: 95 });
    doc.text('AGREED RATE', left + 260, y + 8, { width: 110, align: 'right' });
    doc.text('SUBTOTAL', left + 380, y + 8, { width: pageWidth - 390, align: 'right' });

    y += 26;
    const quintals = (invoice.quantityKg / 100).toFixed(2);
    doc.rect(left, y, pageWidth, 44).strokeColor('#E2E8F0').lineWidth(1).stroke();
    doc.fillColor('#0F172A').font(fonts.bold).fontSize(10.5).text(invoice.cropName, left + 10, y + 9, {
      width: 145,
    });
    doc
      .fillColor('#64748B')
      .font(fonts.regular)
      .fontSize(8.5)
      .text(DELIVERY_TEXT[invoice.pickupOrDelivery], left + 10, y + 25, { width: 145 });

    doc
      .fillColor('#0F172A')
      .font(fonts.regular)
      .fontSize(10)
      .text(`${invoice.quantityKg} ${invoice.unitLabel}`, left + 160, y + 9, { width: 95 });
    doc
      .fillColor('#64748B')
      .fontSize(8.5)
      .text(`(${quintals} quintals)`, left + 160, y + 25, { width: 95 });

    doc
      .fillColor('#0F172A')
      .font(fonts.regular)
      .fontSize(10)
      .text(`${formatPdfCurrency(invoice.agreedPricePerQuintal)} / qtl`, left + 260, y + 14, {
        width: 110,
        align: 'right',
      });
    doc
      .fillColor('#0F172A')
      .font(fonts.bold)
      .fontSize(10.5)
      .text(formatPdfCurrency(invoice.subtotalInr), left + 380, y + 14, {
        width: pageWidth - 390,
        align: 'right',
      });

    // Financial Totals Summary Box
    y += 62;
    const summaryWidth = 245;
    const summaryLeft = left + pageWidth - summaryWidth;

    doc
      .fillColor('#475569')
      .font(fonts.regular)
      .fontSize(10)
      .text('Subtotal (Quantity x Agreed Rate)', summaryLeft, y, { width: 145 });
    doc
      .fillColor('#0F172A')
      .font(fonts.regular)
      .text(formatPdfCurrency(invoice.subtotalInr), summaryLeft + 145, y, {
        width: 100,
        align: 'right',
      });

    y += 20;
    doc
      .fillColor('#475569')
      .font(fonts.regular)
      .text(
        invoice.additionalChargesInr > 0
          ? 'Additional Charges (Recorded)'
          : 'Additional Charges (None recorded)',
        summaryLeft,
        y,
        { width: 145 }
      );
    doc
      .fillColor('#0F172A')
      .font(fonts.regular)
      .text(formatPdfCurrency(invoice.additionalChargesInr), summaryLeft + 145, y, {
        width: 100,
        align: 'right',
      });

    y += 22;
    doc.rect(summaryLeft - 8, y, summaryWidth + 8, 32).fill('#ECFDF5');
    doc
      .fillColor('#064E3B')
      .font(fonts.bold)
      .fontSize(11)
      .text('FINAL PAYABLE AMOUNT', summaryLeft, y + 9, { width: 145 });
    doc
      .fillColor('#065F46')
      .font(fonts.bold)
      .fontSize(12)
      .text(formatPdfCurrency(invoice.finalPayableInr), summaryLeft + 145, y + 8, {
        width: 100,
        align: 'right',
      });

    // Payment & Compliance Details Box
    y += 52;
    doc.rect(left, y, pageWidth, 74).fill('#F8FAFC');
    doc.rect(left, y, pageWidth, 74).strokeColor('#E2E8F0').lineWidth(1).stroke();
    doc
      .fillColor('#0F172A')
      .font(fonts.bold)
      .fontSize(9.5)
      .text('Payment & Verification Details', left + 12, y + 10);
    doc
      .fillColor('#475569')
      .font(fonts.regular)
      .fontSize(9)
      .text(
        `Trade Status: ${invoice.saleStatus.toUpperCase()}   |   Payment Status: ${invoice.paymentStatus.toUpperCase()}   |   Payment Reference: ${invoice.paymentReference || 'Not recorded yet'}`,
        left + 12,
        y + 28,
        { width: pageWidth - 24 }
      )
      .text(
        'Disclaimer: This CropConnect Smart Invoice is a commercial agricultural trade receipt calculated deterministically from agreed deal terms. It is NOT a GST tax invoice unless verified GST registration details are added.',
        left + 12,
        y + 46,
        { width: pageWidth - 24 }
      );

    // Footer
    const footerY = doc.page.height - 62;
    doc.strokeColor('#E2E8F0').lineWidth(1).moveTo(left, footerY).lineTo(left + pageWidth, footerY).stroke();
    doc
      .fillColor('#64748B')
      .font(fonts.regular)
      .fontSize(8.5)
      .text(
        `Generated by CropConnect on ${invoice.generatedAt.replace('T', ' ').slice(0, 19)} UTC · Document Version v${invoice.version}`,
        left,
        footerY + 10,
        { width: pageWidth, align: 'center' }
      );

    doc.end();
  });

  fs.writeFileSync(filePath, buffer);
  return { filePath, buffer };
}
