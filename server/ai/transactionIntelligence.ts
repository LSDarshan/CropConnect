import { ThinkingLevel, Type } from '@google/genai';
import type {
  LanguageCode,
  SmartInvoiceRecord,
  TransactionIntelligenceResult,
  TransactionReportSummary,
} from '../../shared/types.ts';
import { getGeminiClient, withGeminiRetry } from './geminiClient.ts';

function langDirective(language: LanguageCode): string {
  if (language === 'kn-IN') {
    return 'Write ALL output fields ONLY in simple, warm, everyday Kannada (ಕನ್ನಡ script) that a farmer or buyer can easily read and listen to aloud.';
  }
  if (language === 'hi-IN') {
    return 'Write ALL output fields ONLY in simple, warm, everyday Hindi (हिन्दी Devanagari script) that a farmer or buyer can easily read and listen to aloud.';
  }
  return 'Write ALL output fields in simple, clear, everyday English suitable for reading aloud.';
}

const INTELLIGENCE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING },
    explanation: { type: Type.STRING },
    keyPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    anomaliesForReview: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['headline', 'explanation', 'keyPoints', 'anomaliesForReview'],
};

function cleanJsonResponse(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

async function runStructuredIntelligence(
  systemInstruction: string,
  prompt: string,
  language: LanguageCode
): Promise<TransactionIntelligenceResult> {
  const ai = getGeminiClient();
  const attempts: Array<{ model: string; useThinking: boolean }> = [
    { model: 'gemini-4-hydrogen', useThinking: true },
    { model: 'gemini-3.1-flash-lite', useThinking: false },
    { model: 'gemini-3.8-flash-lite', useThinking: false },
  ];

  let parsed: {
    headline?: string;
    explanation?: string;
    keyPoints?: string[];
    anomaliesForReview?: string[];
  } | null = null;
  let lastError: unknown = null;

  for (const attempt of attempts) {
    try {
      const response = await withGeminiRetry(
        () =>
          ai.models.generateContent({
            model: attempt.model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: INTELLIGENCE_SCHEMA,
              ...(attempt.useThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          }),
        1
      );
      const cleaned = cleanJsonResponse(response.text ?? '');
      if (!cleaned) {
        throw new Error('empty response');
      }
      parsed = JSON.parse(cleaned);
      break;
    } catch (err) {
      lastError = err;
      console.warn(
        `[CropConnect] Transaction Intelligence model ${attempt.model} failed, trying next fallback:`,
        err instanceof Error ? err.message.slice(0, 160) : err
      );
    }
  }

  if (!parsed) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Could not generate transaction explanation right now. Please try again.');
  }

  return {
    language,
    headline: String(parsed.headline || '').trim(),
    explanation: String(parsed.explanation || '').trim(),
    keyPoints: Array.isArray(parsed.keyPoints)
      ? parsed.keyPoints.map((x) => String(x).trim()).filter(Boolean).slice(0, 5)
      : [],
    anomaliesForReview: Array.isArray(parsed.anomaliesForReview)
      ? parsed.anomaliesForReview.map((x) => String(x).trim()).filter(Boolean).slice(0, 5)
      : [],
    generatedAt: new Date().toISOString(),
  };
}

export async function explainInvoiceWithAI(input: {
  invoice: SmartInvoiceRecord;
  language: LanguageCode;
}): Promise<TransactionIntelligenceResult> {
  const inv = input.invoice;
  const systemInstruction = `
You are CropConnect Transaction Intelligence explaining a verified agricultural trade invoice.
${langDirective(input.language)}

STRICT RULES:
1. Use ONLY the verified backend-calculated invoice numbers supplied below. NEVER invent taxes, GST, discounts, or extra fees.
2. Clearly note that this is a CropConnect Smart Invoice (commercial trade receipt, not a GST tax invoice).
3. Explain the crop, quantity, agreed price per quintal, subtotal, additional charges (if any), final payable amount, and payment status plainly so it reads naturally aloud.
4. If payment status is PENDING or FAILED, list a gentle reminder in anomaliesForReview for human verification; otherwise keep anomaliesForReview empty.
5. Never modify records or claim payment was processed automatically. No markdown asterisks.
`.trim();

  const prompt = [
    `VERIFIED SMART INVOICE DATA:`,
    `Invoice Number: ${inv.invoiceNumber} | Transaction ID: ${inv.transactionCode} | Date: ${inv.generatedAt.slice(0, 10)}`,
    `Farmer: ${inv.farmerName} (${inv.farmerLocation})`,
    `Buyer: ${inv.buyerBusinessName} (Contact: ${inv.buyerName}, City: ${inv.buyerCity || 'Not specified'})`,
    `Crop: ${inv.cropName} | Quantity: ${inv.quantityKg} ${inv.unitLabel} (${(inv.quantityKg / 100).toFixed(2)} quintals)`,
    `Agreed Price: ₹${inv.agreedPricePerQuintal.toLocaleString('en-IN')} per quintal`,
    `Subtotal: ₹${inv.subtotalInr.toLocaleString('en-IN')}`,
    `Additional Charges: ₹${inv.additionalChargesInr.toLocaleString('en-IN')}`,
    `Final Payable Amount: ₹${inv.finalPayableInr.toLocaleString('en-IN')}`,
    `Delivery Condition: ${inv.pickupOrDelivery} | Trade Status: ${inv.saleStatus}`,
    `Payment Status: ${inv.paymentStatus} | Payment Reference: ${inv.paymentReference ?? 'Not recorded yet'}`,
  ].join('\n');

  return runStructuredIntelligence(systemInstruction, prompt, input.language);
}

export async function explainTransactionsWithAI(input: {
  summary: TransactionReportSummary;
  language: LanguageCode;
}): Promise<TransactionIntelligenceResult> {
  const s = input.summary;
  const systemInstruction = `
You are CropConnect Transaction Intelligence summarizing verified trading activity for a ${s.role}.
${langDirective(input.language)}

STRICT RULES:
1. Use ONLY the verified backend-calculated figures below. NEVER invent transactions, amounts, or future revenue forecasts.
2. Clearly summarize total transactions, total crop quantity traded, total trade value, top crops, payment status breakdown (paid/pending/failed), and any flagged items for human review.
3. If there are 0 transactions in the selected period, state that honestly and concisely.
4. Keep explanation 3 to 5 clear sentences suitable for voice playback. No markdown asterisks.
`.trim();

  const cropLines =
    s.cropSummary.length > 0
      ? s.cropSummary
          .map(
            (c) =>
              `- ${c.cropName}: ${c.transactionCount} trade(s), ${c.totalQuantityKg} kg, ₹${c.totalValueInr.toLocaleString('en-IN')} (avg ₹${c.averagePricePerQuintal.toLocaleString('en-IN')}/qtl)`
          )
          .join('\n')
      : 'None';

  const cpLines =
    s.counterpartySummary.length > 0
      ? s.counterpartySummary
          .map(
            (cp) =>
              `- ${cp.counterpartyName}: ${cp.transactionCount} trade(s), ${cp.totalQuantityKg} kg, ₹${cp.totalValueInr.toLocaleString('en-IN')}`
          )
          .join('\n')
      : 'None';

  const anomalyLines =
    s.anomalies.length > 0
      ? s.anomalies.map((a) => `- [${a.severity}] ${a.title}: ${a.detail}`).join('\n')
      : 'No unusual patterns detected in this period.';

  const prompt = [
    `VERIFIED TRANSACTION REPORT SUMMARY (${s.role.toUpperCase()} — ${s.userName}):`,
    `Period: ${s.periodType} (${s.startDate} to ${s.endDate})`,
    `Total Transactions: ${s.totalTransactions} (Completed: ${s.completedCount}, Confirmed/Pending: ${s.pendingCount}, Cancelled: ${s.cancelledCount})`,
    `Total Quantity Traded (non-cancelled): ${s.totalQuantityKg} kg (${(s.totalQuantityKg / 100).toFixed(2)} quintals)`,
    `Total Value (non-cancelled): ₹${s.totalValueInr.toLocaleString('en-IN')}`,
    `Payment Summary: Paid = ${s.paymentSummary.paidCount} (₹${s.paymentSummary.paidAmountInr.toLocaleString('en-IN')}), Pending = ${s.paymentSummary.pendingCount} (₹${s.paymentSummary.pendingAmountInr.toLocaleString('en-IN')}), Failed = ${s.paymentSummary.failedCount} (₹${s.paymentSummary.failedAmountInr.toLocaleString('en-IN')})`,
    `Crop-Wise Summary:\n${cropLines}`,
    `${s.role === 'farmer' ? 'Buyer-Wise' : 'Farmer-Wise'} Summary:\n${cpLines}`,
    `Deterministic Anomaly Flags for Human Review:\n${anomalyLines}`,
  ].join('\n\n');

  return runStructuredIntelligence(systemInstruction, prompt, input.language);
}
