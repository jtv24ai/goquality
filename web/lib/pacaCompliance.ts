import api from './api';

export interface DefectCount {
  defectType: string;
  defectGroup: string;
  quantity: number;
}

export interface PACAComplianceResult {
  pass: boolean;
  commodity: string;
  deliveryDay: number;
  totalQuantity: number;
  totalDefects: number;
  totalDefectsPercent: number;
  totalDefectsAllowed: number;
  seriousDefects: number;
  seriousDefectsPercent: number;
  seriousDefectsAllowed: number;
  decayDefects: number;
  decayPercent: number;
  decayAllowed: number;
  otherSeriousDefects: number;
  otherSeriousDefectsPercent: number;
  otherSeriousDefectsAllowed: number;
  minorDefects: number;
  minorDefectsPercent: number;
  minorDefectsAllowed: number;
  violations: string[];
}

/**
 * Calculate PACA compliance for an inspection
 */
export async function calculateCompliance(
  commodity: string,
  deliveryDay: number,
  totalQuantity: number,
  defects: DefectCount[]
): Promise<PACAComplianceResult | null> {
  try {
    const response = await api.post('/paca-compliance/calculate', {
      commodity,
      deliveryDay,
      totalQuantity,
      defects,
    });
    return response.data.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}



