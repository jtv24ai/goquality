import OpenAI from 'openai';
import { prisma } from '../../index';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface IngestionResult {
  success: boolean;
  created: number;
  updated: number;
  errors: string[];
  suggestions: string[];
}

/**
 * Ingest dataset (CSV/Excel) and extract entities
 */
export async function ingestDataset(
  data: Array<Record<string, any>>,
  lookupType: string
): Promise<IngestionResult> {
  try {
    const result: IngestionResult = {
      success: true,
      created: 0,
      updated: 0,
      errors: [],
      suggestions: [],
    };

    // Use GPT-4 to analyze the data structure and extract entities
    const sampleData = JSON.stringify(data.slice(0, 5), null, 2);
    
    const prompt = `Analyze this dataset and extract ${lookupType} entities. Return a JSON array of objects with standardized fields.

Sample data:
${sampleData}

For each record, extract:
- name: The primary name/identifier
- code: Any code or ID if present
- metadata: Any additional relevant fields

Return only valid JSON array.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are a data extraction assistant. Return only valid JSON arrays.',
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
    const extracted = JSON.parse(content);
    const entities = Array.isArray(extracted) ? extracted : extracted.entities || [];

    // Process each entity
    for (const entity of entities) {
      try {
        if (!entity.name) {
          result.errors.push(`Skipped entity: missing name`);
          continue;
        }

        // Check if exists
        const existing = await prisma.lookup.findFirst({
          where: {
            type: lookupType,
            name: entity.name,
          },
        });

        if (existing) {
          // Update
          await prisma.lookup.update({
            where: { id: existing.id },
            data: {
              code: entity.code || existing.code,
              metadata: entity.metadata || existing.metadata,
            },
          });
          result.updated++;
        } else {
          // Create
          await prisma.lookup.create({
            data: {
              type: lookupType,
              name: entity.name,
              code: entity.code,
              metadata: entity.metadata || {},
            },
          });
          result.created++;
        }
      } catch (error: any) {
        result.errors.push(`Error processing ${entity.name}: ${error.message}`);
      }
    }

    return result;
  } catch (error) {
    console.error('Error ingesting dataset:', error);
    throw new Error('Failed to ingest dataset');
  }
}

