import OpenAI from 'openai';
import { prisma } from '../../index';
import { extractTextFromLabel } from './labelOcrService';
import { parseLabelText, ParsedLabelData } from './labelParsingService';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface MappedInspectionData {
  fieldMappings: Array<{
    fieldName: string; // Spec name
    value: string | number | boolean | null;
    confidence: number;
    source: 'label' | 'lookup' | 'inferred';
  }>;
  metadata: {
    supplierGrower?: string;
    purchaseOrder?: string;
    loadNumbers?: string[];
    palletId?: string;
    lotNumber?: string;
  };
  confidence: number;
}

/**
 * Mapper Agent: Maps PO/load information from label images to inspection fields
 */
export async function mapLabelToInspection(
  imageBase64: string,
  planId: string,
  barcode?: string
): Promise<MappedInspectionData> {
  try {
    // 1. Extract text from image
    const extractedText = await extractTextFromLabel(imageBase64);

    // 2. Parse label text to get structured data
    const parseResult = await parseLabelText(extractedText, barcode);

    // 3. Get inspection plan to understand field structure
    const plan = await prisma.inspectionPlan.findUnique({
      where: { id: planId },
      include: {
        fields: {
          include: {
            spec: true,
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!plan) {
      throw new Error('Inspection plan not found');
    }

    // 4. Map parsed data to inspection fields using AI
    const fieldMappings = await mapToInspectionFields(
      parseResult.parsedData,
      plan.fields,
      extractedText
    );

    // 5. Calculate overall confidence
    const confidence = calculateOverallConfidence(fieldMappings, parseResult.confidence);

    return {
      fieldMappings,
      metadata: parseResult.parsedData,
      confidence,
    };
  } catch (error) {
    console.error('Error in mapper agent:', error);
    throw new Error('Failed to map label to inspection');
  }
}

/**
 * Map parsed label data to inspection plan fields
 */
async function mapToInspectionFields(
  parsedData: ParsedLabelData,
  planFields: Array<{
    id: string;
    spec: {
      id: string;
      name: string;
      type: string;
      description?: string | null;
    };
    lookupType?: string | null;
  }>,
  rawText: string
): Promise<MappedInspectionData['fieldMappings']> {
  // Build field descriptions for AI
  const fieldDescriptions = planFields.map(f => ({
    name: f.spec.name,
    type: f.spec.type,
    description: f.spec.description || '',
    lookupType: f.lookupType || '',
  }));

  // Use GPT-4 to intelligently map parsed data to fields
  const prompt = `You are mapping label data to inspection form fields. 

Parsed Label Data:
${JSON.stringify(parsedData, null, 2)}

Available Inspection Fields:
${JSON.stringify(fieldDescriptions, null, 2)}

Raw Label Text (for reference):
${rawText}

For each inspection field, determine:
1. If the parsed label data contains a value for this field
2. What the value should be (matching the field type)
3. Confidence level (0-1) of the mapping

Common mappings:
- Commodity → fields with "commodity", "product", "item" in name
- Size → fields with "size", "pack size", "count" in name
- Supplier/Grower → fields with "supplier", "grower", "vendor" in name
- Purchase Order → fields with "PO", "purchase order", "order" in name
- Lot Number → fields with "lot", "lot number", "batch" in name
- Receipt Date → fields with "receipt", "received", "date" in name (Date type)
- Product ID → fields with "product id", "sku", "item number", "product code" in name
- Product Description → fields with "description", "product name", "item description" in name
- Quantity → fields with "qty", "quantity", "amount", "count" in name (Integer/Decimal type)
- Load Numbers → fields with "load", "truck", "shipment" in name
- Pallet ID → fields with "pallet", "pallet id", "pallet number" in name

Return a JSON array of mappings:
[
  {
    "fieldName": "string (exact spec name)",
    "value": "string|number|boolean|null (matching field type)",
    "confidence": 0.0-1.0,
    "source": "label|lookup|inferred"
  }
]

Only include fields where you found a mapping. Return ONLY valid JSON array.`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are a data mapping assistant. Return only valid JSON arrays.',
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
    const parsed = JSON.parse(content);
    
    // Handle both array and object with array property
    const mappings = Array.isArray(parsed) ? parsed : (parsed.mappings || parsed.fieldMappings || []);

    // Validate and enhance mappings with lookup matching
    const enhancedMappings = await Promise.all(
      mappings.map(async (mapping: any) => {
        // If field has lookupType, try to match value against lookups
        const field = planFields.find(f => f.spec.name === mapping.fieldName);
        if (field?.lookupType && mapping.value) {
          const matched = await matchLookupValue(mapping.value, field.lookupType);
          if (matched) {
            return {
              ...mapping,
              value: matched,
              source: 'lookup' as const,
              confidence: Math.min(1.0, mapping.confidence + 0.2), // Boost confidence for matched lookup
            };
          }
        }

        return {
          fieldName: mapping.fieldName,
          value: mapping.value,
          confidence: Math.max(0, Math.min(1, mapping.confidence || 0.5)),
          source: mapping.source || 'label',
        };
      })
    );

    return enhancedMappings;
  } catch (error) {
    console.error('Error mapping to fields:', error);
    // Fallback: simple keyword-based mapping
    return fallbackMapping(parsedData, planFields);
  }
}

/**
 * Match value against lookup table
 */
async function matchLookupValue(
  value: string,
  lookupType: string
): Promise<string | null> {
  try {
    // Try exact match
    let match = await prisma.lookup.findFirst({
      where: {
        type: lookupType,
        name: { equals: value, mode: 'insensitive' },
      },
    });

    if (match) return match.name;

    // Try partial match
    match = await prisma.lookup.findFirst({
      where: {
        type: lookupType,
        name: { contains: value, mode: 'insensitive' },
      },
    });

    return match ? match.name : null;
  } catch (error) {
    console.error('Error matching lookup:', error);
    return null;
  }
}

/**
 * Fallback mapping using simple keyword matching
 */
function fallbackMapping(
  parsedData: ParsedLabelData,
  planFields: Array<{
    spec: { name: string; type: string };
    lookupType?: string | null;
  }>
): MappedInspectionData['fieldMappings'] {
  const mappings: MappedInspectionData['fieldMappings'] = [];

  for (const field of planFields) {
    const fieldNameLower = field.spec.name.toLowerCase();
    let value: string | number | boolean | null = null;
    let confidence = 0.5;

    // Supplier/Grower mapping
    if (
      (fieldNameLower.includes('supplier') || fieldNameLower.includes('grower') || fieldNameLower.includes('vendor')) &&
      parsedData.supplierGrower
    ) {
      value = parsedData.supplierGrower;
      confidence = 0.8;
    }
    // Purchase Order mapping
    else if (
      (fieldNameLower.includes('po') || fieldNameLower.includes('purchase order') || fieldNameLower.includes('order')) &&
      parsedData.purchaseOrder
    ) {
      value = parsedData.purchaseOrder;
      confidence = 0.8;
    }
    // Load Numbers mapping
    else if (
      (fieldNameLower.includes('load') || fieldNameLower.includes('truck') || fieldNameLower.includes('shipment')) &&
      parsedData.loadNumbers &&
      parsedData.loadNumbers.length > 0
    ) {
      value = parsedData.loadNumbers.join(', ');
      confidence = 0.7;
    }
    // Pallet ID mapping
    else if (
      (fieldNameLower.includes('pallet') || fieldNameLower.includes('pallet id')) &&
      parsedData.palletId
    ) {
      value = parsedData.palletId;
      confidence = 0.8;
    }
    // Lot Number mapping
    else if (
      (fieldNameLower.includes('lot') || fieldNameLower.includes('batch')) &&
      parsedData.lotNumber
    ) {
      value = parsedData.lotNumber;
      confidence = 0.8;
    }

    if (value !== null) {
      mappings.push({
        fieldName: field.spec.name,
        value,
        confidence,
        source: 'label',
      });
    }
  }

  return mappings;
}

/**
 * Calculate overall confidence score
 */
function calculateOverallConfidence(
  fieldMappings: MappedInspectionData['fieldMappings'],
  parseConfidence: number
): number {
  if (fieldMappings.length === 0) return 0;

  const avgFieldConfidence =
    fieldMappings.reduce((sum, m) => sum + m.confidence, 0) / fieldMappings.length;

  // Weighted average: 60% field confidence, 40% parse confidence
  return avgFieldConfidence * 0.6 + parseConfidence * 0.4;
}

