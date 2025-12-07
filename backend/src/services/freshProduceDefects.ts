/**
 * Comprehensive list of all fresh produce defects
 * Based on USDA standards for fresh fruits and vegetables
 */

export interface FreshProduceDefect {
  name: string;
  code: string;
  group: string;
  severity: 'serious' | 'non-serious' | 'minor';
  description: string;
  commonIn: string[]; // Commodities where this defect is commonly found
  inspection_notes?: string;
}

export const FRESH_PRODUCE_DEFECTS: FreshProduceDefect[] = [
  // Decay and Rot Defects (Serious)
  {
    name: 'Decay',
    code: 'decay',
    group: 'Decay',
    severity: 'serious',
    description: 'Decomposition or spoilage, including bacterial or fungal growth',
    commonIn: ['All'],
    inspection_notes: 'Any visible decay is considered serious. Check for soft, mushy, or discolored areas',
  },
  {
    name: 'Soft Rot',
    code: 'soft_rot',
    group: 'Decay',
    severity: 'serious',
    description: 'Bacterial soft rot causing tissue breakdown',
    commonIn: ['Broccoli', 'Carrots', 'Celery', 'Lettuce', 'Cauliflower'],
  },
  {
    name: 'Bacterial Rot',
    code: 'bacterial_rot',
    group: 'Decay',
    severity: 'serious',
    description: 'Bacterial infection causing rot',
    commonIn: ['All'],
  },
  {
    name: 'Fungal Decay',
    code: 'fungal_decay',
    group: 'Decay',
    severity: 'serious',
    description: 'Fungal growth and decay',
    commonIn: ['All'],
  },
  {
    name: 'Pin Rot',
    code: 'pin_rot',
    group: 'Decay',
    severity: 'serious',
    description: 'Rotting at the base of florets or small areas',
    commonIn: ['Broccoli', 'Cauliflower'],
    inspection_notes: 'Check base of florets for signs of decay or rot',
  },

  // Freezing and Cold Injury (Serious)
  {
    name: 'Freezing Injury',
    code: 'freezing_injury',
    group: 'Temperature Injury',
    severity: 'serious',
    description: 'Damage from exposure to freezing temperatures, causing water-soaked appearance or blackening',
    commonIn: ['Broccoli', 'Lettuce', 'Celery', 'Carrots'],
    inspection_notes: 'Check for water-soaked areas or blackened tissue',
  },
  {
    name: 'Chilling Injury',
    code: 'chilling_injury',
    group: 'Temperature Injury',
    severity: 'serious',
    description: 'Damage from exposure to temperatures below optimum but above freezing',
    commonIn: ['Tomatoes', 'Peppers', 'Cucumbers', 'Eggplant'],
  },

  // Internal Defects (Serious)
  {
    name: 'Hollow Stem',
    code: 'hollow_stem',
    group: 'Internal Defects',
    severity: 'serious',
    description: 'Hollow or empty stem cavity, especially if dark discoloration affects area greater than 1 inch in aggregate',
    commonIn: ['Broccoli', 'Cauliflower'],
    inspection_notes: 'Cut stems to check for hollow areas with dark discoloration',
  },
  {
    name: 'Black Heart',
    code: 'black_heart',
    group: 'Internal Defects',
    severity: 'serious',
    description: 'Internal blackening of the stem or core, typically visible when cut',
    commonIn: ['Broccoli', 'Cauliflower', 'Celery'],
    inspection_notes: 'Cut stems to inspect internal condition',
  },
  {
    name: 'Internal Breakdown',
    code: 'internal_breakdown',
    group: 'Internal Defects',
    severity: 'serious',
    description: 'Internal tissue breakdown affecting edibility',
    commonIn: ['All'],
  },
  {
    name: 'Internal Discoloration',
    code: 'internal_discoloration',
    group: 'Internal Defects',
    severity: 'serious',
    description: 'Internal discoloration that affects edibility',
    commonIn: ['All'],
  },

  // Oxidation and Browning (Serious)
  {
    name: 'Early Oxidation',
    code: 'early_oxidation',
    group: 'Oxidation',
    severity: 'serious',
    description: 'Premature browning or discoloration indicating quality deterioration',
    commonIn: ['Broccoli', 'Cauliflower', 'Lettuce'],
    inspection_notes: 'Look for brown or darkened areas on florets or leaves',
  },
  {
    name: 'Browning',
    code: 'browning',
    group: 'Oxidation',
    severity: 'serious',
    description: 'Browning that indicates quality deterioration or decay',
    commonIn: ['All'],
  },

  // Disease and Pest Damage (Serious)
  {
    name: 'Disease',
    code: 'disease',
    group: 'Disease',
    severity: 'serious',
    description: 'Plant disease affecting edibility or safety',
    commonIn: ['All'],
  },
  {
    name: 'Insect Damage',
    code: 'insect_damage',
    group: 'Pest Damage',
    severity: 'serious',
    description: 'Insect damage that penetrates the flesh or affects edibility',
    commonIn: ['All'],
  },
  {
    name: 'Worm Damage',
    code: 'worm_damage',
    group: 'Pest Damage',
    severity: 'serious',
    description: 'Damage from worms or larvae',
    commonIn: ['All'],
  },

  // Physical Damage (Minor/Non-Serious)
  {
    name: 'Mechanical Damage',
    code: 'mechanical_damage',
    group: 'Physical Damage',
    severity: 'minor',
    description: 'Physical damage from handling, shipping, or processing',
    commonIn: ['All'],
    inspection_notes: 'Check for cuts, bruises, or broken parts',
  },
  {
    name: 'Bruising',
    code: 'bruising',
    group: 'Physical Damage',
    severity: 'minor',
    description: 'Bruised areas from impact',
    commonIn: ['All'],
  },
  {
    name: 'Cuts',
    code: 'cuts',
    group: 'Physical Damage',
    severity: 'minor',
    description: 'Cuts or wounds from handling',
    commonIn: ['All'],
  },
  {
    name: 'Broken',
    code: 'broken',
    group: 'Physical Damage',
    severity: 'minor',
    description: 'Broken or separated parts',
    commonIn: ['All'],
  },

  // Discoloration (Minor/Non-Serious)
  {
    name: 'Discoloration',
    code: 'discoloration',
    group: 'Discoloration',
    severity: 'minor',
    description: 'Color variations, blemishes, or spots that do not indicate decay',
    commonIn: ['All'],
    inspection_notes: 'Distinguish from serious defects like decay or oxidation',
  },
  {
    name: 'Yellowing',
    code: 'yellowing',
    group: 'Discoloration',
    severity: 'minor',
    description: 'Yellow discoloration indicating age or over-maturity',
    commonIn: ['Broccoli', 'Cauliflower', 'Lettuce', 'Celery'],
    inspection_notes: 'Yellow areas indicate reduced quality but not decay',
  },
  {
    name: 'Sunburn',
    code: 'sunburn',
    group: 'Discoloration',
    severity: 'minor',
    description: 'Sunburn damage causing discoloration',
    commonIn: ['All'],
  },
  {
    name: 'Scarring',
    code: 'scarring',
    group: 'Discoloration',
    severity: 'minor',
    description: 'Surface scars or marks from growth or handling',
    commonIn: ['All'],
    inspection_notes: 'Surface marks that don\'t affect internal quality',
  },

  // Quality Defects (Minor/Non-Serious)
  {
    name: 'Cat Eye',
    code: 'cat_eye',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Small circular blemishes or spots',
    commonIn: ['Broccoli', 'Cauliflower'],
    inspection_notes: 'Cosmetic defect, typically minor',
  },
  {
    name: 'Off Size',
    code: 'offsize',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Size variations outside specified grade requirements',
    commonIn: ['All'],
    inspection_notes: 'Measure against grade specifications',
  },
  {
    name: 'Deformed',
    code: 'deformed',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Misshapen or irregular form that doesn\'t meet grade specifications',
    commonIn: ['All'],
    inspection_notes: 'Check for abnormal shape or structure',
  },
  {
    name: 'Over Mature',
    code: 'over_mature',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Over-maturity affecting quality',
    commonIn: ['All'],
  },
  {
    name: 'Under Mature',
    code: 'under_mature',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Under-maturity affecting quality',
    commonIn: ['All'],
  },
  {
    name: 'Poor Color',
    code: 'poor_color',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Poor color development',
    commonIn: ['All'],
  },
  {
    name: 'Wilting',
    code: 'wilting',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Wilting or loss of turgor',
    commonIn: ['Lettuce', 'Celery', 'Leafy Greens'],
  },
  {
    name: 'Rough Texture',
    code: 'rough_texture',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Rough or coarse texture',
    commonIn: ['All'],
  },
  {
    name: 'Split',
    code: 'split',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Split or cracked surface',
    commonIn: ['All'],
  },
  {
    name: 'Scab',
    code: 'scab',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Scab or corky areas',
    commonIn: ['All'],
  },
  {
    name: 'Russeting',
    code: 'russeting',
    group: 'Quality Defects',
    severity: 'minor',
    description: 'Russet or brownish surface discoloration',
    commonIn: ['All'],
  },
];

/**
 * Get all fresh produce defects
 */
export function getAllFreshProduceDefects(): FreshProduceDefect[] {
  return FRESH_PRODUCE_DEFECTS;
}

/**
 * Get defects filtered by commodity
 */
export function getDefectsForCommodity(commodity: string): FreshProduceDefect[] {
  return FRESH_PRODUCE_DEFECTS.filter(
    defect => defect.commonIn.includes('All') || defect.commonIn.includes(commodity)
  );
}

/**
 * Get defects by severity
 */
export function getDefectsBySeverity(severity: 'serious' | 'non-serious' | 'minor'): FreshProduceDefect[] {
  return FRESH_PRODUCE_DEFECTS.filter(defect => defect.severity === severity);
}

/**
 * Get defects by group
 */
export function getDefectsByGroup(group: string): FreshProduceDefect[] {
  return FRESH_PRODUCE_DEFECTS.filter(defect => defect.group === group);
}



