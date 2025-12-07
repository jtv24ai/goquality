import api from './api';

export interface PACAGuidelines {
  name: string;
  us_grade_standard: string | null;
  optimum_transit_temp_f: number;
  optimum_transit_temp_range: string | null;
  chilling_injury: boolean;
  additional_tolerances: boolean;
  destination_standard: boolean;
  delivery_guidelines: Array<{
    day: number;
    total_defects_allowed_percent: number;
    serious_defects_allowed_percent: number;
    decay_allowed_percent: number;
    other_serious_defects_percent: number;
    minor_defects_allowed_percent: number;
  }>;
}

export interface DeliveryDayGuidelines {
  day: number;
  total_defects_allowed_percent: number;
  serious_defects_allowed_percent: number;
  decay_allowed_percent: number;
  other_serious_defects_percent: number;
  minor_defects_allowed_percent: number;
}

export interface DefectTolerances {
  totalDefectsAllowed: number;
  seriousDefectsAllowed: number;
  decayAllowed: number;
  otherSeriousDefectsAllowed: number;
  minorDefectsAllowed: number;
}

/**
 * Get all available commodities from PACA guidelines
 */
export async function getCommodities(): Promise<string[]> {
  const response = await api.get('/paca/commodities');
  return response.data.data;
}

/**
 * Get full PACA guidelines for a commodity
 */
export async function getCommodityGuidelines(commodityName: string): Promise<PACAGuidelines | null> {
  try {
    const response = await api.get(`/paca/commodity/${encodeURIComponent(commodityName)}`);
    return response.data.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Get delivery day guidelines for a commodity
 */
export async function getDeliveryDayGuidelines(
  commodityName: string,
  day: number
): Promise<DeliveryDayGuidelines | null> {
  try {
    const response = await api.get(`/paca/commodity/${encodeURIComponent(commodityName)}/day/${day}`);
    return response.data.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Get defect tolerances for a commodity and delivery day
 */
export async function getDefectTolerances(
  commodityName: string,
  day: number
): Promise<DefectTolerances | null> {
  try {
    const response = await api.get(`/paca/commodity/${encodeURIComponent(commodityName)}/tolerances/${day}`);
    return response.data.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Check if commodity exists in PACA guidelines
 */
export async function hasCommodity(commodityName: string): Promise<boolean> {
  try {
    const response = await api.get(`/paca/commodity/${encodeURIComponent(commodityName)}/exists`);
    return response.data.data.exists;
  } catch (error) {
    return false;
  }
}



