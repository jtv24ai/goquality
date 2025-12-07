import api from './api';

export interface FreshProduceDefect {
  name: string;
  code: string;
  group: string;
  severity: 'serious' | 'non-serious' | 'minor';
  description: string;
  commonIn: string[];
  inspection_notes?: string;
}

export interface CreateDefectData {
  name: string;
  group: string;
  description?: string;
  severity: 'serious' | 'non-serious' | 'minor';
  commodity: string;
  unitId: string;
  code?: string;
  inspection_notes?: string;
}

/**
 * Get all available fresh produce defects
 */
export async function getAvailableDefects(commodity?: string): Promise<FreshProduceDefect[]> {
  const response = await api.get('/usda-defects/available', {
    params: commodity ? { commodity } : {},
  });
  return response.data.data;
}

/**
 * Create a new defect (user-added)
 */
export async function createDefect(data: CreateDefectData): Promise<{
  id: string;
  name: string;
  group: string;
  severity: string;
  description: string;
  metadata: any;
}> {
  const response = await api.post('/usda-defects/create', data);
  return response.data.data;
}

export interface UpdateDefectData {
  name?: string;
  group?: string;
  description?: string;
  severity?: 'serious' | 'non-serious' | 'minor';
  code?: string;
  inspection_notes?: string;
}

/**
 * Update an existing defect
 */
export async function updateDefect(
  id: string,
  data: UpdateDefectData
): Promise<{
  id: string;
  name: string;
  group: string;
  severity: string;
  description: string;
  metadata: any;
}> {
  const response = await api.put(`/usda-defects/${id}`, data);
  return response.data.data;
}

/**
 * Delete a defect
 */
export async function deleteDefect(id: string): Promise<void> {
  await api.delete(`/usda-defects/${id}`);
}

