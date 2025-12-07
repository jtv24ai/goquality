import OpenAI from 'openai';
import {
  getCommodityGuidelines,
  getDeliveryDayGuidelines,
  parseUSGradeStandard,
  formatGradeStandardExplanation,
  PACAGuidelines,
} from '../pacaService';
import {
  populateUSDADefects,
  getUSDADefectsForCommodity,
  USDADefectInfo,
} from './usdaDefectService';
import { loadCommoditySpecs } from '../commoditySpecsService';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface CommodityProfile {
  commodity: string;
  deliveryDay: number;
  daysSinceShipment: number;
  defectLimits: {
    totalDefectsAllowed: number;
    seriousDefectsAllowed: number;
    decayAllowed: number;
    otherSeriousDefectsAllowed: number;
    minorDefectsAllowed: number;
  };
  temperatureLimits: {
    optimum: number;
    range?: string | null;
    min?: number;
    max?: number;
  };
  usGradeStandard: string | null;
  estimatedShelfLife: ShelfLifeEstimate;
  recommendations: string[];
  defects?: Array<{
    id: string;
    name: string;
    group: string;
    severity: string;
    description: string;
    metadata: any;
  }>;
}

export interface ShelfLifeEstimate {
  typicalDays: number;
  optimalConditionsDays: number;
  currentConditionsDays?: number;
  factors: string[];
  confidence: number;
}

/**
 * USDA Inspector Agent: Builds commodity-specific profiles with PACA standards
 */
export async function buildCommodityProfile(
  commodity: string,
  shipmentDate: Date,
  currentDate: Date = new Date(),
  currentTemperature?: number,
  unitId?: string,
  includeDefects: boolean = false
): Promise<CommodityProfile | null> {
  try {
    // Calculate days since shipment
    const daysSinceShipment = Math.floor(
      (currentDate.getTime() - shipmentDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    // Delivery day is 1-5 (PACA standard)
    const deliveryDay = Math.min(5, Math.max(1, daysSinceShipment + 1));

    // Get PACA guidelines
    const guidelines = getCommodityGuidelines(commodity);
    if (!guidelines) {
      return null;
    }

    // Get delivery day specific guidelines
    const dayGuidelines = getDeliveryDayGuidelines(commodity, deliveryDay);
    if (!dayGuidelines) {
      return null;
    }

        // Load commodity-specific specs if available
        const commoditySpecs = loadCommoditySpecs(commodity);
        
        // Use temperature from specs if available, otherwise from PACA guidelines
        let tempLimits = parseTemperatureLimits(guidelines);
        if (commoditySpecs?.temperature) {
          tempLimits = {
            optimum: commoditySpecs.temperature.optimum_transit_temp_f,
            min: commoditySpecs.temperature.optimum_transit_temp_f - 2,
            max: commoditySpecs.temperature.optimum_transit_temp_f + 2,
            range: commoditySpecs.temperature.recommended_range,
          };
        }

        // Estimate shelf life using AI
        const shelfLifeEstimate = await estimateShelfLife(
          commodity,
          guidelines,
          daysSinceShipment,
          currentTemperature,
          commoditySpecs
        );

    // Generate recommendations
    const recommendations = generateRecommendations(
      guidelines,
      dayGuidelines,
      daysSinceShipment,
      currentTemperature,
      tempLimits
    );

    // Optionally include USDA defects
    let defects;
    if (includeDefects && unitId) {
      try {
        defects = await getUSDADefectsForCommodity(commodity, unitId);
      } catch (error) {
        console.error('Error fetching defects:', error);
        // Continue without defects if fetch fails
      }
    }

    return {
      commodity,
      deliveryDay,
      daysSinceShipment,
      defectLimits: {
        totalDefectsAllowed: dayGuidelines.total_defects_allowed_percent,
        seriousDefectsAllowed: dayGuidelines.serious_defects_allowed_percent,
        decayAllowed: dayGuidelines.decay_allowed_percent,
        otherSeriousDefectsAllowed: dayGuidelines.other_serious_defects_percent,
        minorDefectsAllowed: dayGuidelines.minor_defects_allowed_percent,
      },
      temperatureLimits: {
        optimum: commoditySpecs?.temperature?.optimum_transit_temp_f || guidelines.optimum_transit_temp_f,
        range: commoditySpecs?.temperature?.recommended_range || guidelines.optimum_transit_temp_range,
        ...tempLimits,
      },
      usGradeStandard: guidelines.us_grade_standard,
      estimatedShelfLife: shelfLifeEstimate,
      recommendations,
      defects,
    };
  } catch (error) {
    console.error('Error building commodity profile:', error);
    return null;
  }
}

/**
 * Estimate shelf life using GPT-4 based on commodity, guidelines, and conditions
 */
async function estimateShelfLife(
  commodity: string,
  guidelines: PACAGuidelines,
  daysSinceShipment: number,
  currentTemperature?: number,
  commoditySpecs?: any
): Promise<ShelfLifeEstimate> {
  const gradeStandardExplanation = formatGradeStandardExplanation(guidelines.us_grade_standard);
  const parsedGrade = parseUSGradeStandard(guidelines.us_grade_standard);
  
  const prompt = `You are a USDA quality inspector estimating shelf life for fresh produce.

Commodity: ${commodity}
US Grade Standard: ${guidelines.us_grade_standard || 'N/A'}
${parsedGrade ? `Grade Standard Explanation: ${gradeStandardExplanation}` : ''}
Optimum Transit Temperature: ${guidelines.optimum_transit_temp_f}°F
Chilling Injury Risk: ${guidelines.chilling_injury ? 'Yes' : 'No'}
Additional Tolerances: ${guidelines.additional_tolerances ? 'Yes - Special tolerances apply, consult U.S. Grade Standards' : 'No'}
Destination Standard: ${guidelines.destination_standard ? 'Yes' : 'No'}
Days Since Shipment: ${daysSinceShipment}
Current Temperature: ${currentTemperature ? `${currentTemperature}°F` : 'Unknown'}

IMPORTANT PACA GUIDELINES CONTEXT:
- These guidelines apply to truck shipments primarily
- Rail shipments with longer transit periods use the same maximums as truck shipments
- International ocean shipments use the same maximums unless precedent/proof shows foreign markets expect higher tolerances
- If commodity has an asterisk (*) or additional_tolerances=true, special tolerances and defect types are specified in U.S. Grade Standards

Based on USDA PACA Good Delivery Guidelines and produce science, estimate:
1. Typical shelf life in days under standard conditions
2. Optimal shelf life in days under ideal conditions (proper temperature, humidity, handling)
3. Current conditions shelf life (if temperature provided)
4. Key factors affecting shelf life
5. Confidence level (0-1) of your estimate

Return JSON:
{
  "typicalDays": number,
  "optimalConditionsDays": number,
  "currentConditionsDays": number (optional, if temperature provided),
  "factors": ["factor1", "factor2", ...],
  "confidence": 0.0-1.0
}`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content:
            'You are a USDA quality inspector with expertise in fresh produce shelf life estimation. Return only valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    });

    const content = response.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(content);

    return {
      typicalDays: Math.round(parsed.typicalDays || 7),
      optimalConditionsDays: Math.round(parsed.optimalConditionsDays || 10),
      currentConditionsDays: parsed.currentConditionsDays
        ? Math.round(parsed.currentConditionsDays)
        : undefined,
      factors: Array.isArray(parsed.factors) ? parsed.factors : [],
      confidence: Math.max(0, Math.min(1, parsed.confidence || 0.7)),
    };
  } catch (error) {
    console.error('Error estimating shelf life:', error);
    // Fallback estimates
    return {
      typicalDays: 7,
      optimalConditionsDays: 10,
      factors: ['Temperature control', 'Humidity', 'Handling practices'],
      confidence: 0.5,
    };
  }
}


/**
 * Parse temperature range string to min/max values
 */
function parseTemperatureLimits(guidelines: PACAGuidelines): {
  min?: number;
  max?: number;
} {
  const limits: { min?: number; max?: number } = {};

  if (guidelines.optimum_transit_temp_range) {
    // Try to parse range like "30-32" or "32-35°F"
    const rangeMatch = guidelines.optimum_transit_temp_range.match(
      /(\d+)\s*-\s*(\d+)/
    );
    if (rangeMatch) {
      limits.min = parseFloat(rangeMatch[1]);
      limits.max = parseFloat(rangeMatch[2]);
    }
  }

  // If no range, use optimum ±2°F as safe range
  if (!limits.min || !limits.max) {
    limits.min = guidelines.optimum_transit_temp_f - 2;
    limits.max = guidelines.optimum_transit_temp_f + 2;
  }

  return limits;
}

/**
 * Generate recommendations based on profile
 */
function generateRecommendations(
  guidelines: PACAGuidelines,
  dayGuidelines: any,
  daysSinceShipment: number,
  currentTemperature?: number,
  tempLimits?: { min?: number; max?: number }
): string[] {
  const recommendations: string[] = [];
  const parsedGrade = parseUSGradeStandard(guidelines.us_grade_standard);
  const gradeExplanation = formatGradeStandardExplanation(guidelines.us_grade_standard);

  // US Grade Standard explanation
  if (parsedGrade) {
    recommendations.push(
      `US Grade Standard (${guidelines.us_grade_standard}): ${gradeExplanation}`
    );
  }

  // Special tolerances warning
  if (guidelines.additional_tolerances) {
    recommendations.push(
      '⚠️ Special tolerances apply: This commodity has an asterisk (*) in PACA guidelines. Consult U.S. Grade Standards for specific defect types and tolerances before making breach of contract judgments.'
    );
  }

  // Temperature recommendations
  if (currentTemperature !== undefined) {
    if (currentTemperature < (tempLimits?.min || guidelines.optimum_transit_temp_f - 2)) {
      recommendations.push(
        `Temperature is below optimal range. Current: ${currentTemperature}°F, Optimal: ${guidelines.optimum_transit_temp_f}°F`
      );
    } else if (currentTemperature > (tempLimits?.max || guidelines.optimum_transit_temp_f + 2)) {
      recommendations.push(
        `Temperature is above optimal range. Current: ${currentTemperature}°F, Optimal: ${guidelines.optimum_transit_temp_f}°F`
      );
    }
  }

  // Chilling injury warning
  if (guidelines.chilling_injury && currentTemperature && currentTemperature < 40) {
    recommendations.push(
      'Warning: This commodity is susceptible to chilling injury. Maintain temperature above 40°F.'
    );
  }

  // Delivery day recommendations
  if (daysSinceShipment >= 3) {
    recommendations.push(
      `Commodity has been in transit for ${daysSinceShipment} days. Defect tolerances are higher (Day ${Math.min(5, daysSinceShipment + 1)} standards apply).`
    );
  }

  // Defect tolerance explanations
  if (parsedGrade && parsedGrade.hasSeriousTolerance) {
    recommendations.push(
      `PACA Defect Limits (Day ${dayGuidelines.day}): Maximum ${dayGuidelines.total_defects_allowed_percent}% total defects, including not more than ${dayGuidelines.serious_defects_allowed_percent}% serious damage (including decay) and not more than ${dayGuidelines.decay_allowed_percent}% decay`
    );
  } else if (parsedGrade && parsedGrade.decay !== null) {
    recommendations.push(
      `PACA Defect Limits (Day ${dayGuidelines.day}): Maximum ${dayGuidelines.total_defects_allowed_percent}% total defects, including not more than ${dayGuidelines.decay_allowed_percent}% decay (no separate tolerance for serious damage)`
    );
  } else {
    recommendations.push(
      `PACA Defect Limits (Day ${dayGuidelines.day}): Maximum ${dayGuidelines.total_defects_allowed_percent}% total defects`
    );
    if (dayGuidelines.serious_defects_allowed_percent > 0) {
      recommendations.push(
        `Maximum serious defects (including decay): ${dayGuidelines.serious_defects_allowed_percent}%`
      );
    }
    if (dayGuidelines.decay_allowed_percent > 0) {
      recommendations.push(
        `Maximum decay: ${dayGuidelines.decay_allowed_percent}%`
      );
    }
  }

  // Shipping method note
  recommendations.push(
    'Note: PACA guidelines apply to truck shipments. Rail and international ocean shipments use the same maximums unless precedent/proof shows foreign markets expect higher tolerances.'
  );

  return recommendations;
}

