import fs from 'node:fs';
import path from 'node:path';
import type PDFKit from 'pdfkit';
import type { LanguageCode } from '../../shared/types.ts';

const DOCUMENTS_ROOT = path.resolve(process.cwd(), 'data', 'documents');
const INVOICES_DIR = path.resolve(DOCUMENTS_ROOT, 'invoices');
const REPORTS_DIR = path.resolve(DOCUMENTS_ROOT, 'reports');

export function ensureDocumentDirs(): { invoicesDir: string; reportsDir: string } {
  if (!fs.existsSync(INVOICES_DIR)) fs.mkdirSync(INVOICES_DIR, { recursive: true });
  if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });
  return { invoicesDir: INVOICES_DIR, reportsDir: REPORTS_DIR };
}

export function resolvePrivateDocumentPath(relativeOrAbsPath: string): string | null {
  if (!relativeOrAbsPath) return null;
  const resolved = path.resolve(relativeOrAbsPath);
  if (!resolved.startsWith(DOCUMENTS_ROOT + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return null;
  }
  return resolved;
}

export interface PdfFontSet {
  regular: string;
  bold: string;
  kannada: string;
  hindi: string;
}

function firstExisting(candidates: string[]): string | null {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Registers crisp Latin + Rupee font (DejaVuSans) and Indic Unicode fonts
 * (Noto Sans Kannada & Noto Sans Devanagari, falling back to Unifont/DejaVu)
 * so PDFKit renders Kannada, Hindi, and ₹ symbols cleanly without missing glyphs.
 */
export function registerCropConnectPdfFonts(doc: PDFKit.PDFDocument): PdfFontSet {
  const dejavuRegular = firstExisting([
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
  ]);
  const dejavuBold = firstExisting([
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
  ]);
  const unifont = firstExisting(['/usr/share/fonts/opentype/unifont/unifont.otf']);

  const kannadaFontPath = firstExisting([
    path.resolve(
      process.cwd(),
      'node_modules/@fontsource/noto-sans-kannada/files/noto-sans-kannada-kannada-400-normal.woff'
    ),
    unifont ?? '',
  ]);
  const hindiFontPath = firstExisting([
    path.resolve(
      process.cwd(),
      'node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff'
    ),
    unifont ?? '',
  ]);

  let regular = 'Helvetica';
  let bold = 'Helvetica-Bold';

  if (dejavuRegular) {
    try {
      doc.registerFont('CC-Regular', dejavuRegular);
      regular = 'CC-Regular';
    } catch {
      regular = 'Helvetica';
    }
  }
  if (dejavuBold) {
    try {
      doc.registerFont('CC-Bold', dejavuBold);
      bold = 'CC-Bold';
    } catch {
      bold = 'Helvetica-Bold';
    }
  }

  let kannada = regular;
  if (kannadaFontPath) {
    try {
      doc.registerFont('CC-Kannada', kannadaFontPath);
      kannada = 'CC-Kannada';
    } catch {
      if (unifont) {
        try {
          doc.registerFont('CC-Unifont', unifont);
          kannada = 'CC-Unifont';
        } catch {
          kannada = regular;
        }
      }
    }
  }

  let hindi = regular;
  if (hindiFontPath) {
    try {
      doc.registerFont('CC-Hindi', hindiFontPath);
      hindi = 'CC-Hindi';
    } catch {
      if (unifont) {
        try {
          doc.registerFont('CC-Unifont', unifont);
          hindi = 'CC-Unifont';
        } catch {
          hindi = regular;
        }
      }
    }
  }

  return { regular, bold, kannada, hindi };
}

export function pickIndicFont(fonts: PdfFontSet, language: LanguageCode): string {
  if (language === 'kn-IN') return fonts.kannada;
  if (language === 'hi-IN') return fonts.hindi;
  return fonts.regular;
}

export function formatPdfCurrency(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
