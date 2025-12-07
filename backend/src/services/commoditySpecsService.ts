import * as fs from 'fs';
import * as path from 'path';

export interface CommodityInspectionSpec {
  commodity: string;
  source: string;
  us_standard_section?: string;
  defect_types: {
    serious: Array<{
      name: string;
      code: string;
      severity: 'serious' | 'non-serious' | 'minor';
      description: string;
      inspection_notes?: string;
    }>;
    minor?: Array<{
      name: string;
      code: string;
      severity: 'serious' | 'non-serious' | 'minor';
      description: string;
      inspection_notes?: string;
    }>;
  };
  grade_standards?: Record<string, {
    name: string;
    total_defects_percent: number;
    serious_defects_percent: number;
    decay_percent: number;
    description: string;
  }>;
  tolerances?: Record<string, {
    total_defects_percent: number;
    serious_defects_percent: number;
    decay_percent: number;
    other_serious_defects_percent: number;
    minor_defects_percent: number;
  }>;
  inspection_procedures?: {
    sampling?: {
      method: string;
      notes?: string;
    };
    examination?: {
      visual?: string;
      cutting?: string;
      temperature?: string;
    };
    defect_calculation?: {
      method: string;
      notes?: string;
    };
  };
  temperature?: {
    optimum_transit_temp_f: number;
    recommended_range?: string;
    chilling_injury?: boolean;
    notes?: string;
  };
  paca_delivery_guidelines?: Record<string, {
    total_defects_allowed_percent: number;
    serious_defects_allowed_percent: number;
    decay_allowed_percent: number;
    other_serious_defects_percent: number;
    minor_defects_allowed_percent: number;
  }>;
}

/**
 * Load commodity-specific inspection specifications from JSON file
 */
export function loadCommoditySpecs(commodity: string): CommodityInspectionSpec | null {
  try {
    // Normalize commodity name for file lookup (case-insensitive, handle spaces)
    const normalizedCommodity = commodity.toLowerCase().replace(/\s+/g, '_');
    
    // Try multiple possible file paths
    const possiblePaths = [
      path.join(__dirname, '../../dist/services', `${normalizedCommodity}_inspection_specs.json`),
      path.join(__dirname, '../services', `${normalizedCommodity}_inspection_specs.json`),
      path.join(process.cwd(), 'backend/dist/services', `${normalizedCommodity}_inspection_specs.json`),
      path.join(process.cwd(), 'backend/src/services', `${normalizedCommodity}_inspection_specs.json`),
    ];

    for (const filePath of possiblePaths) {
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const specs = JSON.parse(fileContent) as CommodityInspectionSpec;
        return specs;
      }
    }

    // Also try exact commodity name match
    const exactPaths = [
      path.join(__dirname, '../../dist/services', `${commodity}_inspection_specs.json`),
      path.join(__dirname, '../services', `${commodity}_inspection_specs.json`),
    ];

    for (const filePath of exactPaths) {
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const specs = JSON.parse(fileContent) as CommodityInspectionSpec;
        return specs;
      }
    }

    return null;
  } catch (error) {
    console.error(`Error loading commodity specs for ${commodity}:`, error);
    return null;
  }
}

/**
 * Get defect information from commodity specs
 */
export function getDefectsFromSpecs(specs: CommodityInspectionSpec): Array<{
  name: string;
  code: string;
  severity: 'serious' | 'non-serious' | 'minor';
  description: string;
  inspection_notes?: string;
  group?: string;
}> {
  const defects: Array<{
    name: string;
    code: string;
    severity: 'serious' | 'non-serious' | 'minor';
    description: string;
    inspection_notes?: string;
    group?: string;
  }> = [];

  // Add serious defects
  if (specs.defect_types?.serious) {
    specs.defect_types.serious.forEach(defect => {
      // Determine appropriate group based on defect name/type
      let group = 'Serious Defects';
      if (defect.name.toLowerCase().includes('decay') || defect.name.toLowerCase().includes('rot')) {
        group = 'Decay';
      } else if (defect.name.toLowerCase().includes('freezing') || defect.name.toLowerCase().includes('chilling')) {
        group = 'Temperature Injury';
      } else if (defect.name.toLowerCase().includes('hollow') || defect.name.toLowerCase().includes('black heart') || defect.name.toLowerCase().includes('internal')) {
        group = 'Internal Defects';
      } else if (defect.name.toLowerCase().includes('oxidation') || defect.name.toLowerCase().includes('browning')) {
        group = 'Oxidation';
      }
      
      defects.push({
        ...defect,
        group: group,
      });
    });
  }

  // Add minor/non-serious defects
  if (specs.defect_types?.minor) {
    specs.defect_types.minor.forEach(defect => {
      // Determine appropriate group based on defect name/type
      let group = 'Minor Defects';
      if (defect.name.toLowerCase().includes('mechanical') || defect.name.toLowerCase().includes('bruising') || defect.name.toLowerCase().includes('cut')) {
        group = 'Physical Damage';
      } else if (defect.name.toLowerCase().includes('discoloration') || defect.name.toLowerCase().includes('yellowing') || defect.name.toLowerCase().includes('scarring')) {
        group = 'Discoloration';
      } else if (defect.name.toLowerCase().includes('size') || defect.name.toLowerCase().includes('deformed') || defect.name.toLowerCase().includes('mature')) {
        group = 'Quality Defects';
      }
      
      defects.push({
        ...defect,
        group: group,
        severity: defect.severity === 'minor' ? 'non-serious' : defect.severity,
      });
    });
  }

  return defects;
}

/**
 * Merge USDA agent results with commodity-specific specs
 */
export function mergeDefectData(
  usdaDefects: Array<{
    name: string;
    group: string;
    severity: 'serious' | 'non-serious' | 'minor';
    description: string;
    usdaLimits?: any;
    sources?: string[];
    additionalInfo?: string;
  }>,
  commoditySpecs: CommodityInspectionSpec | null
): Array<{
  name: string;
  group: string;
  severity: 'serious' | 'non-serious' | 'minor';
  description: string;
  usdaLimits?: any;
  sources?: string[];
  additionalInfo?: string;
  code?: string;
  inspection_notes?: string;
  commodity_specific?: boolean;
}> {
  if (!commoditySpecs) {
    return usdaDefects;
  }

  const specsDefects = getDefectsFromSpecs(commoditySpecs);
  const merged: Array<{
    name: string;
    group: string;
    severity: 'serious' | 'non-serious' | 'minor';
    description: string;
    usdaLimits?: any;
    sources?: string[];
    additionalInfo?: string;
    code?: string;
    inspection_notes?: string;
    commodity_specific?: boolean;
  }> = [];

  // Create a map of USDA defects by name (case-insensitive)
  const usdaDefectsMap = new Map<string, typeof usdaDefects[0]>();
  usdaDefects.forEach(defect => {
    usdaDefectsMap.set(defect.name.toLowerCase(), defect);
  });

  // Process specs defects - merge with USDA if exists, otherwise add as new
  const processedSpecsDefects = new Set<string>();
  
  specsDefects.forEach(specDefect => {
    const key = specDefect.name.toLowerCase();
    processedSpecsDefects.add(key);
    
    const usdaDefect = usdaDefectsMap.get(key);
    
    if (usdaDefect) {
      // Merge: use USDA data but enhance with specs details
      // Prefer specs group, description, and inspection notes
      merged.push({
        ...usdaDefect,
        group: specDefect.group || usdaDefect.group, // Prefer specs group
        code: specDefect.code,
        inspection_notes: specDefect.inspection_notes,
        description: specDefect.description || usdaDefect.description, // Prefer specs description
        severity: specDefect.severity || usdaDefect.severity, // Prefer specs severity
        commodity_specific: true,
        additionalInfo: usdaDefect.additionalInfo 
          ? `${usdaDefect.additionalInfo}\n\nInspection Notes: ${specDefect.inspection_notes || 'See USDA standards'}`
          : `Inspection Notes: ${specDefect.inspection_notes || 'See USDA standards'}`,
      });
    } else {
      // New defect from specs only
      merged.push({
        name: specDefect.name,
        group: specDefect.group || 'Quality Defects',
        severity: specDefect.severity,
        description: specDefect.description,
        code: specDefect.code,
        inspection_notes: specDefect.inspection_notes,
        sources: [commoditySpecs.source],
        commodity_specific: true,
        additionalInfo: `Source: ${commoditySpecs.source}${specDefect.inspection_notes ? `\nInspection Notes: ${specDefect.inspection_notes}` : ''}`,
      });
    }
  });

  // Add USDA defects that weren't in specs
  usdaDefects.forEach(usdaDefect => {
    const key = usdaDefect.name.toLowerCase();
    if (!processedSpecsDefects.has(key)) {
      merged.push({
        ...usdaDefect,
        commodity_specific: false,
      });
    }
  });

  return merged;
}

