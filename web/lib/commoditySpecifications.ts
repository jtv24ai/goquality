import api from './api';

export interface CommoditySpecification {
  id: string;
  commodity: string;
  controlPoint: 'Field' | 'Receiving' | 'PackLine' | 'ColdStorage' | 'Shipping';
  unitId: string;
  usGradeStandard?: string;
  optimumTransitTemp?: number;
  description?: string;
  pacaGuidelines?: any;
  defectIds: string[];
  metadata?: {
    defectOrganization?: {
      serious: string[];
      nonSerious: string[];
    };
    [key: string]: any;
  };
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  defects?: Array<{
    id: string;
    name: string;
    group: string;
    severity: string;
    description: string;
    metadata?: any;
  }>;
}

export interface CreateSpecificationData {
  commodity: string;
  controlPoint: 'Field' | 'Receiving' | 'PackLine' | 'ColdStorage' | 'Shipping';
  unitId: string;
  usGradeStandard?: string;
  optimumTransitTemp?: number;
  description?: string;
  pacaGuidelines?: any;
  defectIds?: string[];
  metadata?: any;
}

/**
 * Get all commodity specifications
 */
export async function getCommoditySpecifications(
  commodity?: string,
  controlPoint?: string,
  unitId?: string
): Promise<CommoditySpecification[]> {
  const params: any = {};
  if (commodity) params.commodity = commodity;
  if (controlPoint) params.controlPoint = controlPoint;
  if (unitId) params.unitId = unitId;

  const response = await api.get('/commodity-specifications', { params });
  return response.data.data;
}

/**
 * Get specification by ID
 */
export async function getCommoditySpecificationById(
  id: string
): Promise<CommoditySpecification> {
  const response = await api.get(`/commodity-specifications/${id}`);
  return response.data.data;
}

/**
 * Get specification by commodity and control point
 */
export async function getCommoditySpecification(
  commodity: string,
  controlPoint: string,
  unitId: string
): Promise<CommoditySpecification | null> {
  try {
    const response = await api.get(
      `/commodity-specifications/commodity/${encodeURIComponent(commodity)}/control-point/${controlPoint}`,
      { params: { unitId } }
    );
    return response.data.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Create a new commodity specification
 */
export async function createCommoditySpecification(
  data: CreateSpecificationData
): Promise<CommoditySpecification> {
  const response = await api.post('/commodity-specifications', data);
  return response.data.data;
}

/**
 * Update a commodity specification
 */
export async function updateCommoditySpecification(
  id: string,
  data: Partial<CreateSpecificationData>
): Promise<CommoditySpecification> {
  const response = await api.put(`/commodity-specifications/${id}`, data);
  return response.data.data;
}

/**
 * Copy specification to other control points
 */
export async function copySpecificationToControlPoints(
  id: string,
  targetControlPoints: string[]
): Promise<{ copied: number; specifications: CommoditySpecification[] }> {
  const response = await api.post(`/commodity-specifications/${id}/copy`, {
    targetControlPoints,
  });
  return response.data.data;
}

/**
 * Delete a commodity specification
 */
export async function deleteCommoditySpecification(
  id: string
): Promise<void> {
  await api.delete(`/commodity-specifications/${id}`);
}

