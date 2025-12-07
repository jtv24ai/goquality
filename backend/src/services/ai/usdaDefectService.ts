import OpenAI from 'openai';
import { prisma } from '../../index';
import { loadCommoditySpecs, mergeDefectData } from '../commoditySpecsService';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface USDADefectInfo {
  name: string;
  group: string; // Defect group name (Decay, Physical Damage, etc.)
  severity: 'serious' | 'non-serious' | 'minor';
  description: string;
  usdaLimits?: {
    maxPercent?: number;
    tolerance?: string;
    gradeStandard?: string;
  };
  sources: string[]; // URLs or references to USDA sources
  additionalInfo?: string; // Additional context from USDA standards
  code?: string; // Commodity-specific defect code
  inspection_notes?: string; // Specific inspection procedures/notes
  commodity_specific?: boolean; // Whether this defect comes from commodity-specific specs
}

export interface USDACommodityDefects {
  commodity: string;
  defects: USDADefectInfo[];
  usGradeStandard?: string;
  sources: string[];
}

/**
 * Research USDA defect standards for a commodity using GPT-4
 * Searches .gov and .edu sources for official USDA inspection standards
 */
export async function researchUSDADefects(
  commodity: string
): Promise<USDACommodityDefects | null> {
  const prompt = `You are a USDA quality inspector researching official USDA grade standards and defect specifications for ${commodity}.

UNDERSTANDING PACA GUIDELINES TABLE FORMAT:
The PACA Good Delivery Guidelines table uses a specific number format in the "U.S. Grade Standards" and "Maximum % of Defects Allowed" columns:
- First number: Maximum total percentage of damage (defects) allowable for F.O.B sale at destination
- Second number (if present): Maximum percentage of allowable serious damage, INCLUDING decay
- Third number: Maximum percentage of decay allowable
- Example: "15-8-3" means 15% total damage, including not more than 8% serious damage (including decay) and not more than 3% decay
- Two-number format (e.g., "10-2"): No separate tolerance for serious damage, only total and decay
- Asterisk (*) next to commodity name: Special tolerances and defect types - consult U.S. Grade Standards before making breach of contract judgments

ABBREVIATIONS USED IN PACA GUIDELINES:
- "stds" = U.S. Grade Standards
- "vsd" = very serious damage
- "int." = internal
- "ext." = external
- "sda" = sunken discolored areas

APPLICABILITY:
- Guidelines primarily apply to truck shipments
- Rail shipments (longer transit) use same maximums as truck shipments
- International ocean shipments use same maximums unless precedent/proof shows foreign markets expect higher tolerances

CRITICAL: Properly classify defects as "serious" vs "non-serious" based on USDA standards:

SERIOUS DEFECTS (must be classified as "serious"):
- Decay (soft rot, bacterial rot, fungal decay, any form of decomposition)
- Freezing injury (when commodity is susceptible)
- Internal breakdown or discoloration that affects edibility
- Insect damage that penetrates the flesh or affects edibility
- Disease that affects edibility or safety
- Any defect that makes the product unfit for human consumption
- Defects that cause rapid deterioration or spoilage
- Defects that exceed USDA tolerance limits for serious defects in grade standards

NON-SERIOUS DEFECTS (must be classified as "non-serious" or "minor"):
- Surface blemishes that don't affect edibility
- Minor discoloration or cosmetic issues
- Slight bruising that doesn't affect quality
- Minor shape irregularities
- Surface defects that don't penetrate
- Quality defects that don't affect safety or edibility
- Defects that are within acceptable tolerance limits

Research requirements:
1. Find official USDA Agricultural Marketing Service (AMS) standards from .gov sources
2. Review university extension (.edu) resources that reference USDA standards
3. Identify ALL serious defects with their specific limits/tolerances - these are CRITICAL for PACA compliance
4. Identify ALL non-serious defects and quality conditions
5. Include defect groups (Decay, Physical Damage, Discoloration, Quality Defects, etc.)
6. For EACH defect, clearly determine if it's serious or non-serious based on:
   - Does it affect edibility or safety? → SERIOUS
   - Does it cause rapid deterioration? → SERIOUS
   - Is it mentioned as a serious defect in USDA grade standards? → SERIOUS
   - Is it only a cosmetic or quality issue? → NON-SERIOUS
7. Provide specific defect information including:
   - Defect name
   - Defect group/category
   - Severity (serious, non-serious, or minor) - BE PRECISE
   - Detailed description
   - USDA tolerance limits (if specified)
   - Grade standard references
   - Source URLs or references

Focus on:
- USDA Grade Standards (e.g., U.S. Fancy, U.S. No. 1, U.S. No. 2)
- PACA Good Delivery Guidelines
- AMS Fresh Products Standards
- Official USDA inspection manuals

Return JSON:
{
  "commodity": "${commodity}",
  "usGradeStandard": "string (e.g., 'U.S. No. 1', '10-2')",
  "sources": ["url1", "url2", ...],
  "defects": [
    {
      "name": "Defect Name",
      "group": "Defect Group (Decay, Physical Damage, Discoloration, Quality Defects, etc.)",
      "severity": "serious" | "non-serious" | "minor",
      "description": "Detailed description of the defect and why it's classified as serious/non-serious",
      "usdaLimits": {
        "maxPercent": number (optional),
        "tolerance": "string (optional, e.g., 'Not more than 5%')",
        "gradeStandard": "string (optional)"
      },
      "sources": ["url1", "url2"],
      "additionalInfo": "Additional context from USDA standards explaining the classification (optional)"
    }
  ]
}

Be comprehensive and accurate - properly classify each defect as serious or non-serious based on USDA standards.`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content:
            'You are a USDA quality inspector with access to official USDA Agricultural Marketing Service standards. Research and return comprehensive defect information from .gov and .edu sources. Return only valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
      max_tokens: 4000,
    });

    const content = response.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(content);

    return {
      commodity: parsed.commodity || commodity,
      usGradeStandard: parsed.usGradeStandard,
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      defects: Array.isArray(parsed.defects)
        ? parsed.defects.map((d: any) => ({
            name: d.name || '',
            group: d.group || 'Quality Defects',
            severity: d.severity || 'non-serious',
            description: d.description || '',
            usdaLimits: d.usdaLimits || undefined,
            sources: Array.isArray(d.sources) ? d.sources : [],
            additionalInfo: d.additionalInfo || undefined,
          }))
        : [],
    };
  } catch (error) {
    console.error('Error researching USDA defects:', error);
    return null;
  }
}

/**
 * Auto-populate USDA defects for a commodity into the database
 * Creates defect groups and defect types with USDA information
 */
export async function populateUSDADefects(
  commodity: string,
  unitId: string
): Promise<{
  groupsCreated: number;
  defectsCreated: number;
  defects: Array<{ id: string; name: string; group: string }>;
}> {
  try {
    // Research USDA defects
    const usdaData = await researchUSDADefects(commodity);
    if (!usdaData || usdaData.defects.length === 0) {
      throw new Error(`No USDA defect data found for ${commodity}`);
    }

    // Load commodity-specific inspection specs
    const commoditySpecs = loadCommoditySpecs(commodity);
    
    // Merge USDA defects with commodity-specific specs
    const mergedDefects = mergeDefectData(usdaData.defects, commoditySpecs);

    let groupsCreated = 0;
    let defectsCreated = 0;
    const createdDefects: Array<{ id: string; name: string; group: string }> = [];

    // Group defects by their group name
    const defectsByGroup = new Map<string, typeof mergedDefects>();
    for (const defect of mergedDefects) {
      if (!defectsByGroup.has(defect.group)) {
        defectsByGroup.set(defect.group, []);
      }
      defectsByGroup.get(defect.group)!.push(defect);
    }

    // Create defect groups and defects
    for (const [groupName, defects] of defectsByGroup.entries()) {
      // Find or create defect group
      let defectGroup = await prisma.defectGroup.findFirst({
        where: {
          name: groupName,
          unitId: unitId,
        },
      });

      if (!defectGroup) {
        defectGroup = await prisma.defectGroup.create({
          data: {
            name: groupName,
            description: `USDA ${groupName} defects for ${commodity}`,
            unitId: unitId,
          },
        });
        groupsCreated++;
      }

      // Create defect types
      for (const defect of defects) {
        // Check if defect already exists
        const existingDefect = await prisma.defectType.findFirst({
          where: {
            name: defect.name,
            commodity: commodity,
            unitId: unitId,
          },
        });

        if (!existingDefect) {
          const metadata: any = {
            severity: defect.severity,
            usdaLimits: defect.usdaLimits || null,
            sources: defect.sources || [],
            additionalInfo: defect.additionalInfo || null,
            researchedAt: new Date().toISOString(),
          };

          // Add commodity-specific information
          if (defect.code) {
            metadata.code = defect.code;
          }
          if (defect.inspection_notes) {
            metadata.inspection_notes = defect.inspection_notes;
          }
          if (defect.commodity_specific !== undefined) {
            metadata.commodity_specific = defect.commodity_specific;
          }
          if (commoditySpecs) {
            metadata.commodity_specs_source = commoditySpecs.source;
            if (commoditySpecs.us_standard_section) {
              metadata.us_standard_section = commoditySpecs.us_standard_section;
            }
          }

          const created = await prisma.defectType.create({
            data: {
              name: defect.name,
              groupId: defectGroup.id,
              description: defect.description,
              commodity: commodity,
              metadata: metadata,
              unitId: unitId,
            },
          });

          defectsCreated++;
          createdDefects.push({
            id: created.id,
            name: created.name,
            group: groupName,
          });
        } else {
          // Update existing defect with merged metadata
          const existingMetadata = (existingDefect.metadata as any) || {};
          const metadata: any = {
            ...existingMetadata,
            severity: defect.severity,
            usdaLimits: defect.usdaLimits || existingMetadata.usdaLimits || null,
            sources: [...new Set([...(existingMetadata.sources || []), ...(defect.sources || [])])],
            additionalInfo: defect.additionalInfo || existingMetadata.additionalInfo || null,
            researchedAt: existingMetadata.researchedAt || new Date().toISOString(),
          };

          // Add/update commodity-specific information
          if (defect.code) {
            metadata.code = defect.code;
          }
          if (defect.inspection_notes) {
            metadata.inspection_notes = defect.inspection_notes;
          }
          if (defect.commodity_specific !== undefined) {
            metadata.commodity_specific = defect.commodity_specific;
          }
          if (commoditySpecs) {
            metadata.commodity_specs_source = commoditySpecs.source;
            if (commoditySpecs.us_standard_section) {
              metadata.us_standard_section = commoditySpecs.us_standard_section;
            }
          }

          await prisma.defectType.update({
            where: { id: existingDefect.id },
            data: {
              metadata: metadata,
              description: defect.description || existingDefect.description,
              groupId: defectGroup.id,
            },
          });
        }
      }
    }

    return {
      groupsCreated,
      defectsCreated,
      defects: createdDefects,
    };
  } catch (error) {
    console.error('Error populating USDA defects:', error);
    throw error;
  }
}

/**
 * Get USDA defect information for a commodity (from database or research)
 */
export async function getUSDADefectsForCommodity(
  commodity: string,
  unitId: string
): Promise<Array<{
  id: string;
  name: string;
  group: string;
  severity: string;
  description: string;
  metadata: any;
}>> {
  const defects = await prisma.defectType.findMany({
    where: {
      commodity: commodity,
      unitId: unitId,
    },
    include: {
      group: {
        select: {
          name: true,
        },
      },
    },
  });

  return defects.map(d => ({
    id: d.id,
    name: d.name,
    group: d.group?.name || 'Unknown',
    severity: (d.metadata as any)?.severity || 'non-serious',
    description: d.description || '',
    metadata: d.metadata,
  }));
}

