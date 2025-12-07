import fs from 'fs';
import path from 'path';

export interface DeliveryGuidelines {
  day: number;
  total_defects_allowed_percent: number;
  serious_defects_allowed_percent: number;
  decay_allowed_percent: number;
  other_serious_defects_percent: number;
  minor_defects_allowed_percent: number;
}

export interface PACAGuidelines {
  name: string;
  us_grade_standard: string | null;
  optimum_transit_temp_f: number;
  optimum_transit_temp_range: string | null;
  chilling_injury: boolean;
  additional_tolerances: boolean;
  destination_standard: boolean;
  delivery_guidelines: DeliveryGuidelines[];
}

interface PACAData {
  version: string;
  last_updated: string;
  source_url: string;
  commodities: PACAGuidelines[];
}

let pacaData: PACAData | null = null;

/**
 * Load PACA guidelines from JSON file
 */
export function loadPACAGuidelines(): PACAData {
  if (pacaData) {
    return pacaData;
  }

  try {
    const filePath = path.join(process.cwd(), '..', 'paca_guidelines.json');
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    pacaData = JSON.parse(fileContent) as PACAData;
    return pacaData;
  } catch (error) {
    console.error('Error loading PACA guidelines:', error);
    throw new Error('Failed to load PACA guidelines');
  }
}

/**
 * Get all available commodities
 * Returns both PACA commodity names and common aliases
 */
export function getAllCommodities(): string[] {
  const data = loadPACAGuidelines();
  const pacaCommodities = data.commodities.map(c => c.name);
  
  // Add common aliases that map to PACA commodities
  const commonNames = [
    'Broccoli',
    'Beets', // Maps to Broccoli guidelines
    'Carrots', // Maps to Carrots, Topped
    'Celery',
    'Cabbage',
    'Cauliflower',
    'Lettuce', // Maps to Lettuce, Head (Iceberg)
  ];
  
  // Combine and deduplicate
  const allCommodities = [...new Set([...commonNames, ...pacaCommodities])];
  return allCommodities.sort();
}

/**
 * Commodity name aliases/mappings for fuzzy matching
 * Maps simple commodity names to PACA guideline names
 */
const COMMODITY_ALIASES: Record<string, string[]> = {
  'broccoli': ['Broccoli'],
  'beets': ['Carrots, Topped'], // Use Carrots guidelines as closest match (Beets not in PACA, but similar root vegetable)
  'carrots': ['Carrots, Topped', 'Carrots, Bunched', 'Carrots, Trimmed Tops'],
  'celery': ['Celery'],
  'cabbage': ['Cabbage'],
  'cauliflower': ['Cauliflower'],
  'lettuce': ['Lettuce, Head (Iceberg)', 'Lettuce, Leaf'],
};

/**
 * Normalize commodity name for matching
 */
function normalizeCommodityName(name: string): string {
  return name.toLowerCase().trim();
}

/**
 * Find PACA commodity name from alias or direct match
 */
function findPACACommodityName(commodityName: string): string | null {
  const normalized = normalizeCommodityName(commodityName);
  const data = loadPACAGuidelines();
  
  // Check direct match first
  const directMatch = data.commodities.find(
    c => normalizeCommodityName(c.name) === normalized
  );
  if (directMatch) {
    return directMatch.name;
  }
  
  // Check aliases
  const aliases = COMMODITY_ALIASES[normalized];
  if (aliases) {
    // Try each alias in order
    for (const alias of aliases) {
      const match = data.commodities.find(
        c => normalizeCommodityName(c.name) === normalizeCommodityName(alias)
      );
      if (match) {
        return match.name;
      }
    }
  }
  
  // Try fuzzy matching - check if commodity name starts with the input
  const fuzzyMatch = data.commodities.find(
    c => normalizeCommodityName(c.name).startsWith(normalized) ||
         normalized.startsWith(normalizeCommodityName(c.name).split(',')[0])
  );
  if (fuzzyMatch) {
    return fuzzyMatch.name;
  }
  
  return null;
}

/**
 * Get PACA guidelines for a specific commodity
 * Supports aliases and fuzzy matching
 */
export function getCommodityGuidelines(commodityName: string): PACAGuidelines | null {
  const data = loadPACAGuidelines();
  const pacaCommodityName = findPACACommodityName(commodityName);
  
  if (!pacaCommodityName) {
    return null;
  }
  
  const commodity = data.commodities.find(
    c => c.name === pacaCommodityName
  );
  return commodity || null;
}

/**
 * Get delivery day guidelines for a commodity
 */
export function getDeliveryDayGuidelines(
  commodityName: string,
  day: number
): DeliveryGuidelines | null {
  const guidelines = getCommodityGuidelines(commodityName);
  if (!guidelines) {
    return null;
  }

  const dayGuidelines = guidelines.delivery_guidelines.find(g => g.day === day);
  return dayGuidelines || null;
}

/**
 * Get defect tolerances for a commodity and delivery day
 */
export function getDefectTolerances(commodityName: string, day: number) {
  const dayGuidelines = getDeliveryDayGuidelines(commodityName, day);
  if (!dayGuidelines) {
    return null;
  }

  return {
    totalDefectsAllowed: dayGuidelines.total_defects_allowed_percent,
    seriousDefectsAllowed: dayGuidelines.serious_defects_allowed_percent,
    decayAllowed: dayGuidelines.decay_allowed_percent,
    otherSeriousDefectsAllowed: dayGuidelines.other_serious_defects_percent,
    minorDefectsAllowed: dayGuidelines.minor_defects_allowed_percent,
  };
}

/**
 * Check if commodity exists in PACA guidelines
 */
export function hasCommodity(commodityName: string): boolean {
  return getCommodityGuidelines(commodityName) !== null;
}

/**
 * Parse US Grade Standard format to extract defect tolerances
 * Format examples:
 * - "15-8-3" means 15% total damage, 8% serious (including decay), 3% decay
 * - "10-2" means 10% total damage, 2% decay (no separate serious tolerance)
 * 
 * Returns parsed values or null if format is invalid
 */
export function parseUSGradeStandard(gradeStandard: string | null): {
  totalDefects: number;
  seriousDefects: number | null;
  decay: number | null;
  hasSeriousTolerance: boolean;
} | null {
  if (!gradeStandard) {
    return null;
  }

  // Remove any non-numeric characters except hyphens
  const cleaned = gradeStandard.replace(/[^\d-]/g, '');
  const parts = cleaned.split('-').map(p => parseInt(p, 10)).filter(n => !isNaN(n));

  if (parts.length === 0) {
    return null;
  }

  // First number is always total defects
  const totalDefects = parts[0];

  if (parts.length === 1) {
    // Only one number: total defects only
    return {
      totalDefects,
      seriousDefects: null,
      decay: null,
      hasSeriousTolerance: false,
    };
  } else if (parts.length === 2) {
    // Two numbers: total defects and decay (no separate serious tolerance)
    return {
      totalDefects,
      seriousDefects: null,
      decay: parts[1],
      hasSeriousTolerance: false,
    };
  } else if (parts.length >= 3) {
    // Three numbers: total defects, serious (including decay), decay
    return {
      totalDefects,
      seriousDefects: parts[1],
      decay: parts[2],
      hasSeriousTolerance: true,
    };
  }

  return null;
}

/**
 * Format US Grade Standard explanation for display
 */
export function formatGradeStandardExplanation(gradeStandard: string | null): string {
  const parsed = parseUSGradeStandard(gradeStandard);
  if (!parsed) {
    return gradeStandard || 'Not specified';
  }

  if (parsed.hasSeriousTolerance) {
    return `${parsed.totalDefects}% total damage, including not more than ${parsed.seriousDefects}% serious damage (including decay) and not more than ${parsed.decay}% decay`;
  } else if (parsed.decay !== null) {
    return `${parsed.totalDefects}% total damage, including not more than ${parsed.decay}% decay (no separate tolerance for serious damage)`;
  } else {
    return `${parsed.totalDefects}% total damage (maximum percentage of condition defects)`;
  }
}

/**
 * Get PACA guidelines context information
 * Returns information about abbreviations, special tolerances, and applicability
 */
export function getPACAGuidelinesContext(): {
  abbreviations: Record<string, string>;
  applicability: string[];
  formatExplanation: string;
} {
  return {
    abbreviations: {
      'stds': 'U.S. Grade Standards',
      'vsd': 'very serious damage',
      'int.': 'internal',
      'ext.': 'external',
      'sda': 'sunken discolored areas',
    },
    applicability: [
      'Guidelines primarily apply to truck shipments',
      'Rail shipments with longer transit periods use the same maximums as truck shipments',
      'International ocean shipments use the same maximums unless precedent/proof shows foreign markets expect higher tolerances',
    ],
    formatExplanation: 'The number format (e.g., "15-8-3") represents: first number = total defects %, second number = serious defects % (including decay), third number = decay %. Two-number format means no separate tolerance for serious damage.',
  };
}

