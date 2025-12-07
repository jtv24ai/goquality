import api from './api';

export interface USDADefect {
  id: string;
  name: string;
  group: string;
  severity: 'serious' | 'non-serious' | 'minor';
  description: string;
  metadata?: {
    severity: string;
    usdaLimits?: {
      maxPercent?: number;
      tolerance?: string;
      gradeStandard?: string;
    };
    sources?: string[];
    additionalInfo?: string;
  };
}

export interface PopulateDefectsResult {
  groupsCreated: number;
  defectsCreated: number;
  defects: Array<{ id: string; name: string; group: string }>;
}

/**
 * Research USDA defects for a commodity (does not save to database)
 */
export async function researchUSDADefects(
  commodity: string
): Promise<{
  commodity: string;
  usGradeStandard?: string;
  sources: string[];
  defects: Array<{
    name: string;
    group: string;
    severity: string;
    description: string;
    usdaLimits?: any;
    sources: string[];
    additionalInfo?: string;
  }>;
}> {
  const response = await api.get(`/usda-defects/research/${encodeURIComponent(commodity)}`);
  return response.data.data;
}

/**
 * Auto-populate USDA defects for a commodity into the database
 */
export async function populateUSDADefects(
  commodity: string,
  unitId: string
): Promise<PopulateDefectsResult> {
  const response = await api.post('/usda-defects/populate', {
    commodity,
    unitId,
  });
  return response.data.data;
}

/**
 * Get USDA defects for a commodity (from database)
 */
export async function getUSDADefectsForCommodity(
  commodity: string,
  unitId: string
): Promise<USDADefect[]> {
  const response = await api.get(`/usda-defects/commodity/${encodeURIComponent(commodity)}`, {
    params: { unitId },
  });
  return response.data.data;
}



