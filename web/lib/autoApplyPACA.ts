import api from './api';
import { getCommodityGuidelines, type PACAGuidelines } from './paca';
import type { Spec } from '@/app/inspection-plans/[id]/builder/page';

interface PlanField {
  id?: string;
  specId: string;
  spec?: Spec;
  order: number;
  required: boolean;
  lookupType?: string;
}

/**
 * Ensure a spec exists, creating it if necessary
 * Returns the spec ID and optionally the full spec object
 */
async function ensureSpec(
  name: string,
  type: string,
  description?: string,
  defaultValue?: string
): Promise<{ id: string; spec?: Spec }> {
  try {
    // Try to find existing spec
    const specsResponse = await api.get('/specs');
    const existingSpec = specsResponse.data.data.find(
      (s: Spec) => s.name.toLowerCase() === name.toLowerCase() && s.type === type
    );

    if (existingSpec) {
      return { id: existingSpec.id, spec: existingSpec };
    }

    // Create new spec
    const userStr = localStorage.getItem('user');
    if (!userStr) throw new Error('User not found');
    const user = JSON.parse(userStr);
    const unitId = user.units?.[0]?.unitId;

    const createResponse = await api.post('/specs', {
      name,
      type,
      description,
      unitId: unitId || null, // null means shared
    });

    const newSpec = createResponse.data.data;
    return { id: newSpec.id, spec: newSpec };
  } catch (error) {
    console.error(`Error ensuring spec "${name}":`, error);
    throw error;
  }
}

/**
 * Auto-apply PACA guidelines to inspection plan
 * Returns new fields to add and plan metadata to update
 */
export async function autoApplyPACASpecs(
  commodity: string,
  existingFields: PlanField[],
  specs: Spec[]
): Promise<{
  newFields: PlanField[];
  planUpdates: {
    usGradeStandard?: string;
    optimumTransitTemp?: number;
  };
}> {
  if (!commodity || commodity.trim() === '') {
    return { newFields: [], planUpdates: {} };
  }

  // Load PACA guidelines
  const guidelines = await getCommodityGuidelines(commodity);
  if (!guidelines) {
    return { newFields: [], planUpdates: {} };
  }

  const newFields: PlanField[] = [];
  const planUpdates: { usGradeStandard?: string; optimumTransitTemp?: number } = {};

  // Store PACA metadata
  if (guidelines.us_grade_standard) {
    planUpdates.usGradeStandard = guidelines.us_grade_standard;
  }
  if (guidelines.optimum_transit_temp_f) {
    planUpdates.optimumTransitTemp = guidelines.optimum_transit_temp_f;
  }

  // Check if fields already exist
  const existingFieldNames = existingFields.map(f => {
    const spec = specs.find(s => s.id === f.specId);
    return spec?.name.toLowerCase();
  });

  // 1. US Grade Standard field
  if (!existingFieldNames.includes('us grade standard')) {
    try {
      const { id: specId, spec } = await ensureSpec(
        'US Grade Standard',
        'Text',
        'USDA Grade Standard from PACA guidelines'
      );
      newFields.push({
        specId,
        spec,
        order: existingFields.length + newFields.length,
        required: true,
      });
    } catch (error) {
      console.error('Failed to create US Grade Standard spec:', error);
    }
  }

  // 2. Optimum Transit Temperature field
  if (!existingFieldNames.includes('optimum transit temperature')) {
    try {
      const { id: specId, spec } = await ensureSpec(
        'Optimum Transit Temperature',
        'Temperature',
        'Optimum transit temperature in Fahrenheit from PACA guidelines'
      );
      newFields.push({
        specId,
        spec,
        order: existingFields.length + newFields.length,
        required: false,
      });
    } catch (error) {
      console.error('Failed to create Optimum Transit Temperature spec:', error);
    }
  }

  // 3. Delivery Day field (required for PACA calculation)
  if (!existingFieldNames.includes('delivery day')) {
    try {
      const { id: specId, spec } = await ensureSpec(
        'Delivery Day',
        'Integer',
        'Delivery day (1-5) for PACA defect tolerance calculation'
      );
      newFields.push({
        specId,
        spec,
        order: existingFields.length + newFields.length,
        required: true,
      });
    } catch (error) {
      console.error('Failed to create Delivery Day spec:', error);
    }
  }

  // 4. Total Inspected Quantity field (required for defect percentage calculation)
  if (!existingFieldNames.some(name => name?.includes('total') && name?.includes('quantity'))) {
    try {
      const { id: specId, spec } = await ensureSpec(
        'Total Inspected Quantity',
        'Integer',
        'Total quantity inspected for defect percentage calculation'
      );
      newFields.push({
        specId,
        spec,
        order: existingFields.length + newFields.length,
        required: true,
      });
    } catch (error) {
      console.error('Failed to create Total Inspected Quantity spec:', error);
    }
  }

  return { newFields, planUpdates };
}

