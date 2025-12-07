import api from './api';

// ==================== Mapper Agent ====================

export interface MappedInspectionData {
  fieldMappings: Array<{
    fieldName: string;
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
 * Map label image to inspection fields using Mapper Agent
 */
export async function mapLabelToInspection(
  planId: string,
  imageFile: File,
  barcode?: string
): Promise<MappedInspectionData> {
  const formData = new FormData();
  formData.append('planId', planId);
  formData.append('image', imageFile);
  if (barcode) {
    formData.append('barcode', barcode);
  }

  const response = await api.post('/agents/mapper', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data.data;
}

// ==================== USDA Inspector Agent ====================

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
  estimatedShelfLife: {
    typicalDays: number;
    optimalConditionsDays: number;
    currentConditionsDays?: number;
    factors: string[];
    confidence: number;
  };
  recommendations: string[];
}

/**
 * Build commodity profile using USDA Inspector Agent
 */
export async function buildCommodityProfile(
  commodity: string,
  shipmentDate: Date,
  currentDate?: Date,
  currentTemperature?: number,
  unitId?: string,
  includeDefects?: boolean
): Promise<CommodityProfile> {
  const response = await api.post('/agents/usda-inspector', {
    commodity,
    shipmentDate: shipmentDate.toISOString(),
    currentDate: currentDate?.toISOString(),
    currentTemperature,
    unitId,
    includeDefects,
  });

  return response.data.data;
}

// ==================== QC Agent ====================

export interface QCInspectionResult {
  sampleSize: number;
  isValidSample: boolean;
  totalCounted: number;
  averageConfidence: number;
  counts: Array<{
    count: number;
    confidence: number;
    description?: string;
    imageIndex: number;
  }>;
  anomalies: Array<{
    type: 'count_variance' | 'visual_defect' | 'sampling_issue' | 'other';
    severity: 'low' | 'medium' | 'high';
    description: string;
    imageIndex?: number;
    confidence: number;
  }>;
  statistics: {
    mean: number;
    median: number;
    stdDev: number;
    min: number;
    max: number;
  };
  recommendations: string[];
}

/**
 * Perform QC inspection using QC Agent with base64 images
 */
export async function performQCInspection(
  images: string[], // base64 encoded images
  commodity: string,
  totalQuantity: number,
  sampleSize?: number
): Promise<QCInspectionResult> {
  const response = await api.post('/agents/qc', {
    images,
    commodity,
    totalQuantity,
    sampleSize,
  });

  return response.data.data;
}

/**
 * Perform QC inspection using QC Agent with file uploads
 */
export async function performQCInspectionWithFiles(
  imageFiles: File[],
  commodity: string,
  totalQuantity: number,
  sampleSize?: number
): Promise<QCInspectionResult> {
  const formData = new FormData();
  formData.append('commodity', commodity);
  formData.append('totalQuantity', totalQuantity.toString());
  if (sampleSize) {
    formData.append('sampleSize', sampleSize.toString());
  }
  imageFiles.forEach((file, index) => {
    formData.append('images', file);
  });

  const response = await api.post('/agents/qc/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data.data;
}

/**
 * Convert File to base64 string
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix if present
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

