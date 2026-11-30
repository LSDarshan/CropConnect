import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { LanguageCode, TransactionReportSummary } from '../../shared/types.ts';
import {
  ensureDocumentDirs,
  formatPdfCurrency,
  pickIndicFont,
  registerCropConnectPdfFonts,
} from './pdfFonts.ts';

const LOCALIZED_REPORT_BANNER: Record<LanguageCode, { title: string; subtitle: string }> = {
  'kn-IN': {
    title: 'CropConnect ವಹಿವಾಟು ವರದಿ — ಕೃಷಿ ಮಾರಾಟ ಮತ್ತು ಪಾವತಿ ಸಾರಾಂಶ',
    subtitle: 'ಈ ವರದಿಯು ದೃಢಪಟ್ಟ ಬೆಳೆ ವಹಿವಾಟುಗಳು, ಪ್ರಮಾಣ ಮತ್ತು ಪಾವತಿ ಸ್ಥಿತಿಯ ನಿಜವಾದ ಲೆಕ್ಕಾಚಾರವಾಗಿದೆ.',
  },
  'hi-IN': {
    title: 'CropConnect लेन-देन रिपोर्ट — फसल व्यापार और भुगतान सारांश',
    subtitle: 'यह रिपोर्ट सत्यापित फसल लेन-देन, मात्रा और भुगतान स्थिति का सटीक विवरण है।',
  },
  'en-IN': {
    title: 'CropConnect Transaction Report — Verified Trade & Payment Ledger',
    subtitle: 'All quantities, totals, and payment statuses are deterministically calculated from recorded trades.',
  },
};

export async function renderTransactionReportPdf(
  summary: TransactionReportSummary,
  language: LanguageCode = 'en-IN',
  reportIdTag?: string
): Promise<{ filePath: string; buffer: Buffer }> {
  const { reportsDir } = ensureDocumentDirs();
  const safeTag = (reportIdTag || `${summary.role}-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.resolve(
    reportsDir,
    `CC-RPT-${summary.periodType}-${summary.startDate}-to-${summary.endDate}-${safeTag}.pdf`
  );

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
      info: {
        Title: `CropConnect Transaction Report (${summary.startDate} to ${summary.endDate})`,
        Author: 'CropConnect Agricultural Marketplace',
        Subject: `${summary.role} ${summary.periodType} transaction report`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fonts = registerCropConnectPdfFonts(doc);
    const left = doc.page.margins.left;
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    const ensureSpace = (needed: number, currentY: number): number => {
      if (currentY + needed > doc.page.height - 60) {
        doc.addPage();
        return doc.page.margins.top;
      }
      return currentY;
    };

    // Header Band
    doc.rect(left, 38, pageWidth, 68).fill('#065F46');
    doc.fillColor('#FFFFFF').font(fonts.bold).fontSize(20).text('CropConnect', left + 16, 50);
    doc
      .fillColor('#D1FAE5')
      .font(fonts.regular)
      .fontSize(9.5)
      .text(
        `Transaction Report · ${summary.role === 'farmer' ? 'Farmer Statement' : 'Buyer Statement'}`,
        left + 16,
        76
      );

    doc
      .fillColor('#FFFFFF')
      .font(fonts.bold)
      .fontSize(11)
      .text(`${summary.periodType.toUpperCase()} REPORT`, left + pageWidth - 210, 50, {
        width: 194,
        align: 'right',
      });
    doc
      .fillColor('#ECFDF5')
      .font(fonts.regular)
      .fontSize(9)
      .text(`Period: ${summary.startDate} to ${summary.endDate}`, left + pageWidth - 210, 66, {
        width: 194,
        align: 'right',
      })
      .text(`Account: ${summary.userName}`, left + pageWidth - 210, 80, {
        width: 194,
        align: 'right',
      });

    // Localized Banner
    let y = 116;
    const banner = LOCALIZED_REPORT_BANNER[language] ?? LOCALIZED_REPORT_BANNER['en-IN'];
    doc.rect(left, y, pageWidth, 38).fill('#ECFDF5');
    doc.fillColor('#064E3B').font(pickIndicFont(fonts, language)).fontSize(10.5).text(
      banner.title,
      left + 12,
      y + 7,
      { width: pageWidth - 24 }
    );
    doc.fillColor('#334155').font(pickIndicFont(fonts, language)).fontSize(8.5).text(
      banner.subtitle,
      left + 12,
      y + 22,
      { width: pageWidth - 24 }
    );

    // 4-Column Executive KPI Strip
    y += 50;
    const kpiGap = 10;
    const kpiW = (pageWidth - kpiGap * 3) / 4;
    const kpis: Array<[string, string, string]> = [
      ['TOTAL TRANSACTIONS', String(summary.totalTransactions), `${summary.completedCount} completed · ${summary.pendingCount} pending · ${summary.cancelledCount} cancelled`],
      ['TOTAL QUANTITY', `${summary.totalQuantityKg.toLocaleString('en-IN')} kg`, `${(summary.totalQuantityKg / 100).toFixed(2)} quintals`],
      ['TOTAL TRADE VALUE', formatPdfCurrency(summary.totalValueInr), 'Non-cancelled recorded trades'],
      ['PAID AMOUNT', formatPdfCurrency(summary.paymentSummary.paidAmountInr), `${summary.paymentSummary.paidCount} paid · ${summary.paymentSummary.pendingCount} pending · ${summary.paymentSummary.failedCount} failed`],
    ];

    kpis.forEach(([label, value, sub], idx) => {
      const x = left + idx * (kpiW + kpiGap);
      doc.rect(x, y, kpiW, 60).fill('#F8FAFC');
      doc.rect(x, y, kpiW, 60).strokeColor('#CBD5E1').lineWidth(0.8).stroke();
      doc.fillColor('#64748B').font(fonts.bold).fontSize(7.5).text(label, x + 8, y + 8, { width: kpiW - 16 });
      doc.fillColor('#065F46').font(fonts.bold).fontSize(11.5).text(value, x + 8, y + 22, { width: kpiW - 16 });
      doc.fillColor('#475569').font(fonts.regular).fontSize(7.5).text(sub, x + 8, y + 40, { width: kpiW - 16 });
    });

    // Crop-Wise Summary Table
    y += 76;
    y = ensureSpace(80, y);
    doc.fillColor('#0F172A').font(fonts.bold).fontSize(11).text('1. Crop-Wise Summary', left, y);
    y += 18;
    doc.rect(left, y, pageWidth, 22).fill('#F1F5F9');
    doc.fillColor('#334155').font(fonts.bold).fontSize(8.5);
    doc.text('CROP', left + 8, y + 6, { width: 140 });
    doc.text('TRADES', left + 155, y + 6, { width: 65, align: 'right' });
    doc.text('QUANTITY (KG)', left + 225, y + 6, { width: 95, align: 'right' });
    doc.text('AVG RATE / QTL', left + 325, y + 6, { width: 95, align: 'right' });
    doc.text('TOTAL VALUE', left + 425, y + 6, { width: pageWidth - 433, align: 'right' });
    y += 22;

    if (summary.cropSummary.length === 0) {
      doc.fillColor('#64748B').font(fonts.regular).fontSize(9).text('No recorded crop trades in this period.', left + 8, y + 8);
      y += 26;
    } else {
      for (const row of summary.cropSummary) {
        y = ensureSpace(24, y);
        doc.rect(left, y, pageWidth, 22).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
        doc.fillColor('#0F172A').font(fonts.bold).fontSize(9).text(row.cropName, left + 8, y + 6, { width: 140 });
        doc.font(fonts.regular).text(String(row.transactionCount), left + 155, y + 6, { width: 65, align: 'right' });
        doc.text(`${row.totalQuantityKg.toLocaleString('en-IN')} kg`, left + 225, y + 6, { width: 95, align: 'right' });
        doc.text(formatPdfCurrency(row.averagePricePerQuintal), left + 325, y + 6, { width: 95, align: 'right' });
        doc.font(fonts.bold).text(formatPdfCurrency(row.totalValueInr), left + 425, y + 6, { width: pageWidth - 433, align: 'right' });
        y += 22;
      }
    }

    // Counterparty Summary (Buyer-wise for Farmer, Farmer-wise for Buyer)
    y += 16;
    y = ensureSpace(80, y);
    doc
      .fillColor('#0F172A')
      .font(fonts.bold)
      .fontSize(11)
      .text(
        summary.role === 'farmer' ? '2. Buyer-Wise Summary' : '2. Farmer-Wise Summary',
        left,
        y
      );
    y += 18;
    doc.rect(left, y, pageWidth, 22).fill('#F1F5F9');
    doc.fillColor('#334155').font(fonts.bold).fontSize(8.5);
    doc.text(summary.role === 'farmer' ? 'BUYER' : 'FARMER', left + 8, y + 6, { width: 210 });
    doc.text('TRADES', left + 225, y + 6, { width: 70, align: 'right' });
    doc.text('QUANTITY (KG)', left + 305, y + 6, { width: 100, align: 'right' });
    doc.text('TOTAL VALUE', left + 415, y + 6, { width: pageWidth - 423, align: 'right' });
    y += 22;

    if (summary.counterpartySummary.length === 0) {
      doc.fillColor('#64748B').font(fonts.regular).fontSize(9).text('No counterparty trades in this period.', left + 8, y + 8);
      y += 26;
    } else {
      for (const row of summary.counterpartySummary) {
        y = ensureSpace(24, y);
        doc.rect(left, y, pageWidth, 22).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
        doc.fillColor('#0F172A').font(fonts.bold).fontSize(9).text(row.counterpartyName, left + 8, y + 6, { width: 210 });
        doc.font(fonts.regular).text(String(row.transactionCount), left + 225, y + 6, { width: 70, align: 'right' });
        doc.text(`${row.totalQuantityKg.toLocaleString('en-IN')} kg`, left + 305, y + 6, { width: 100, align: 'right' });
        doc.font(fonts.bold).text(formatPdfCurrency(row.totalValueInr), left + 415, y + 6, { width: pageWidth - 423, align: 'right' });
        y += 22;
      }
    }

    // Payment Financial Summary
    y += 16;
    y = ensureSpace(72, y);
    doc.fillColor('#0F172A').font(fonts.bold).fontSize(11).text('3. Financial & Payment Status Summary', left, y);
    y += 18;
    doc.rect(left, y, pageWidth, 42).fill('#F8FAFC');
    doc.rect(left, y, pageWidth, 42).strokeColor('#CBD5E1').lineWidth(0.8).stroke();
    doc.fillColor('#15803D').font(fonts.bold).fontSize(9).text(
      `PAID: ${summary.paymentSummary.paidCount} (${formatPdfCurrency(summary.paymentSummary.paidAmountInr)})`,
      left + 10,
      y + 14,
      { width: pageWidth / 3 - 10 }
    );
    doc.fillColor('#B45309').font(fonts.bold).fontSize(9).text(
      `PENDING: ${summary.paymentSummary.pendingCount} (${formatPdfCurrency(summary.paymentSummary.pendingAmountInr)})`,
      left + pageWidth / 3,
      y + 14,
      { width: pageWidth / 3 - 10 }
    );
    doc.fillColor('#B91C1C').font(fonts.bold).fontSize(9).text(
      `FAILED: ${summary.paymentSummary.failedCount} (${formatPdfCurrency(summary.paymentSummary.failedAmountInr)})`,
      left + (pageWidth / 3) * 2,
      y + 14,
      { width: pageWidth / 3 - 10 }
    );

    // Detailed Transactions Table
    y += 58;
    y = ensureSpace(80, y);
    doc.fillColor('#0F172A').font(fonts.bold).fontSize(11).text('4. Detailed Transaction Ledger', left, y);
    y += 18;
    doc.rect(left, y, pageWidth, 22).fill('#F1F5F9');
    doc.fillColor('#334155').font(fonts.bold).fontSize(8);
    doc.text('DATE / TXN ID', left + 6, y + 6, { width: 105 });
    doc.text('CROP', left + 112, y + 6, { width: 70 });
    doc.text(summary.role === 'farmer' ? 'BUYER' : 'FARMER', left + 185, y + 6, { width: 95 });
    doc.text('QTY', left + 282, y + 6, { width: 45, align: 'right' });
    doc.text('AMOUNT', left + 330, y + 6, { width: 75, align: 'right' });
    doc.text('STATUS', left + 412, y + 6, { width: pageWidth - 418, align: 'right' });
    y += 22;

    if (summary.transactions.length === 0) {
      doc.fillColor('#64748B').font(fonts.regular).fontSize(9).text('No transactions recorded in the selected date range.', left + 8, y + 8);
      y += 26;
    } else {
      for (const txn of summary.transactions) {
        y = ensureSpace(30, y);
        doc.rect(left, y, pageWidth, 28).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
        doc.fillColor('#0F172A').font(fonts.bold).fontSize(8).text(txn.createdAt.slice(0, 10), left + 6, y + 4, { width: 105 });
        doc.fillColor('#64748B').font(fonts.regular).fontSize(7).text(txn.transactionCode, left + 6, y + 15, { width: 105 });
        doc.fillColor('#0F172A').font(fonts.bold).fontSize(8.5).text(txn.cropName, left + 112, y + 8, { width: 70 });
        doc.font(fonts.regular).fontSize(8).text(
          summary.role === 'farmer' ? txn.buyerBusinessName : txn.farmerName,
          left + 185,
          y + 8,
          { width: 95 }
        );
        doc.text(`${txn.quantityKg} kg`, left + 282, y + 8, { width: 45, align: 'right' });
        doc.font(fonts.bold).text(formatPdfCurrency(txn.totalAmountInr), left + 330, y + 8, { width: 75, align: 'right' });
        doc.fillColor('#334155').font(fonts.regular).fontSize(7.5).text(
          `${txn.status.toUpperCase()} / ${txn.paymentStatus.toUpperCase()}`,
          left + 412,
          y + 8,
          { width: pageWidth - 418, align: 'right' }
        );
        y += 28;
      }
    }

    // Anomalies / Review Flags Section (if any)
    if (summary.anomalies.length > 0) {
      y += 16;
      y = ensureSpace(60, y);
      doc.fillColor('#92400E').font(fonts.bold).fontSize(10.5).text('5. Items Flagged for Human Review', left, y);
      y += 16;
      for (const flag of summary.anomalies) {
        y = ensureSpace(28, y);
        doc.fillColor('#0F172A').font(fonts.bold).fontSize(8.5).text(`• ${flag.title}`, left + 8, y, { width: pageWidth - 16 });
        y += 12;
        doc.fillColor('#475569').font(fonts.regular).fontSize(8).text(flag.detail, left + 16, y, { width: pageWidth - 24 });
        y += 14;
      }
    }

    // Footer
    const footerY = doc.page.height - 48;
    doc.strokeColor('#E2E8F0').lineWidth(0.8).moveTo(left, footerY).lineTo(left + pageWidth, footerY).stroke();
    doc
      .fillColor('#64748B')
      .font(fonts.regular)
      .fontSize(8)
      .text(
        `CropConnect Transaction Report · Generated ${summary.generatedAt.replace('T', ' ').slice(0, 19)} UTC`,
        left,
        footerY + 8,
        { width: pageWidth, align: 'center' }
      );

    doc.end();
  });

  fs.writeFileSync(filePath, buffer);
  return { filePath, buffer };
}
