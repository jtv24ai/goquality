import OpenAI from 'openai';
import { prisma } from '../../index';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface ParsedLabelData {
  // Basic identification fields
  commodity?: string;
  size?: string;
  purchaseOrder?: string;
  lot?: string;
  lotNumber?: string; // Alias for lot
  receiptDate?: string; // ISO date string
  productId?: string;
  productDescription?: string;
  qty?: number;
  quantity?: number; // Alias for qty
  grower?: string;
  supplierGrower?: string; // Alias for grower
  // Additional fields
  loadNumbers?: string[];
  palletId?: string;
  [key: string]: any;
}

export interface LabelParseResult {
  parsedData: ParsedLabelData;
  confidence: number;
  rawText: string;
}

/**
 * Parse extracted text to identify inspection-related data
 */
export async function parseLabelText(
  extractedText: string,
  barcode?: string
): Promise<LabelParseResult> {
  try {
    // First, try to get data from barcode mapping if barcode exists
    if (barcode) {
      const barcodeMapping = await prisma.barcodeMapping.findUnique({
        where: { barcode },
      });

      if (barcodeMapping) {
        return {
          parsedData: barcodeMapping.data as ParsedLabelData,
          confidence: 1.0,
          rawText: extractedText,
        };
      }
    }

    // Get lookup data to help with matching
    const growers = await prisma.lookup.findMany({
      where: { type: 'Grower' },
      select: { name: true },
    });

    const suppliers = await prisma.lookup.findMany({
      where: { type: 'Supplier' },
      select: { name: true },
    });

    const lookupNames = [...growers, ...suppliers].map(l => l.name).join(', ');

    // Use GPT-4 to parse the text
    const prompt = `You are parsing text extracted from a pallet tag or carton label for quality control inspection. Extract the following information from the text:

Text to parse:
${extractedText}

Available suppliers/growers (for matching): ${lookupNames}

Extract and return a JSON object with the following fields (use null if not found):
- commodity: Product commodity name (e.g., "Broccoli", "Carrots", "Lettuce")
- size: Product size (e.g., "Large", "Medium", "24ct", "1lb")
- purchaseOrder: Purchase order number (look for "PO", "P.O.", "Purchase Order", "Order #", etc.)
- lot: Lot number or Lot ID (look for "Lot", "Lot #", "Lot Number", "Batch", etc.)
- receiptDate: Receipt date in ISO format (YYYY-MM-DD) if found, otherwise null
- productId: Product ID, SKU, or item number
- productDescription: Product description or name
- qty: Quantity as a number (extract numeric value)
- grower: Grower name (try to match against the provided list)
- loadNumbers: Array of load numbers (look for "Load", "Load #", "Load Number", etc.)
- palletId: Pallet ID or Pallet Number

Return ONLY valid JSON, no additional text. Format:
{
  "commodity": "string or null",
  "size": "string or null",
  "purchaseOrder": "string or null",
  "lot": "string or null",
  "receiptDate": "YYYY-MM-DD or null",
  "productId": "string or null",
  "productDescription": "string or null",
  "qty": number or null,
  "grower": "string or null",
  "loadNumbers": ["string"] or null,
  "palletId": "string or null"
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are a data extraction assistant. Return only valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content || '{}';
    const parsedData: ParsedLabelData = JSON.parse(content);

    // Normalize aliases
    if (parsedData.lotNumber && !parsedData.lot) {
      parsedData.lot = parsedData.lotNumber;
    }
    if (parsedData.quantity && !parsedData.qty) {
      parsedData.qty = parsedData.quantity;
    }
    if (parsedData.supplierGrower && !parsedData.grower) {
      parsedData.grower = parsedData.supplierGrower;
    }
    if (parsedData.grower && !parsedData.supplierGrower) {
      parsedData.supplierGrower = parsedData.grower;
    }

    // Calculate confidence based on how many critical fields were found
    const criticalFields = ['commodity', 'purchaseOrder', 'grower', 'lot', 'qty'];
    const fieldsFound = criticalFields.filter(
      field => parsedData[field] !== null && parsedData[field] !== undefined
    ).length;
    const confidence = fieldsFound / criticalFields.length;

    // Try to match supplier/grower against lookup table
    if (parsedData.grower || parsedData.supplierGrower) {
      const growerName = parsedData.grower || parsedData.supplierGrower;
      if (growerName) {
        const matched = await matchSupplierGrower(growerName);
        if (matched) {
          parsedData.grower = matched;
          parsedData.supplierGrower = matched;
        }
      }
    }

    return {
      parsedData,
      confidence,
      rawText: extractedText,
    };
  } catch (error) {
    console.error('Error parsing label text:', error);
    throw new Error('Failed to parse label text');
  }
}

/**
 * Match supplier/grower name against lookup table
 */
async function matchSupplierGrower(name: string): Promise<string | null> {
  try {
    // Try exact match first
    let match = await prisma.lookup.findFirst({
      where: {
        type: { in: ['Grower', 'Supplier'] },
        name: { equals: name, mode: 'insensitive' },
      },
    });

    if (match) {
      return match.name;
    }

    // Try partial match
    match = await prisma.lookup.findFirst({
      where: {
        type: { in: ['Grower', 'Supplier'] },
        name: { contains: name, mode: 'insensitive' },
      },
    });

    return match ? match.name : null;
  } catch (error) {
    console.error('Error matching supplier/grower:', error);
    return null;
  }
}

