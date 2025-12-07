'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import { useTranslation } from '@/contexts/TranslationContext';
import PACASpecsPreview from '@/components/PACASpecsPreview';
import { autoApplyPACASpecs } from '@/lib/autoApplyPACA';
import CommoditySelector from '@/components/CommoditySelector';
import { populateUSDADefects } from '@/lib/usdaDefects';
import DefectSelector from '@/components/DefectSelector';
import { getCommoditySpecification, getCommoditySpecifications } from '@/lib/commoditySpecifications';
import type { ControlPointGroup, DefectOrganization } from '@/components/SpecificationDefectSelector';

// Sortable Field Item Component
function SortableFieldItem({
  id,
  field,
  index,
  spec,
  onRemove,
  onUpdateRequired,
  onMoveUp,
  onMoveDown,
}: {
  id: string;
  field: PlanField;
  index: number;
  spec?: Spec;
  onRemove: () => void;
  onUpdateRequired: (required: boolean) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: 'grab',
  };

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        padding: '1rem',
        border: isDragging ? '2px solid #228B22' : '1px solid #e0e0e0',
        borderRadius: '4px',
        backgroundColor: isDragging ? '#f0f7f2' : '#fafafa',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div
            {...attributes}
            {...listeners}
            style={{
              cursor: 'grab',
              padding: '0.25rem',
              display: 'flex',
              alignItems: 'center',
              color: '#666',
              fontSize: '1.2rem',
            }}
            title="Drag to reorder"
          >
            ⋮⋮
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
              {spec?.name || 'Unknown Spec'} ({spec?.type || 'Unknown'})
              {field.required && (
                <span style={{ color: 'red', marginLeft: '0.5rem' }}>*</span>
              )}
            </div>
            <div style={{ fontSize: '0.875rem', color: '#666' }}>
              <Trans>Order</Trans>: {field.order + 1}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {onMoveUp && (
            <button
              onClick={onMoveUp}
              style={{
                padding: '0.25rem 0.5rem',
                backgroundColor: '#f5f5f5',
                border: '1px solid #ddd',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
              title="Move up"
            >
              ↑
            </button>
          )}
          {onMoveDown && (
            <button
              onClick={onMoveDown}
              style={{
                padding: '0.25rem 0.5rem',
                backgroundColor: '#f5f5f5',
                border: '1px solid #ddd',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
              title="Move down"
            >
              ↓
            </button>
          )}
          <button
            onClick={onRemove}
            style={{
              padding: '0.25rem 0.5rem',
              backgroundColor: '#fee',
              border: '1px solid #fcc',
              borderRadius: '4px',
              cursor: 'pointer',
              color: 'red',
            }}
            title="Remove"
          >
            ×
          </button>
        </div>
      </div>
      <div style={{ marginTop: '0.5rem', display: 'flex', gap: '1rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.875rem' }}>
          <input
            type="checkbox"
            checked={field.required}
            onChange={(e) => onUpdateRequired(e.target.checked)}
          />
          <Trans>Required</Trans>
        </label>
      </div>
    </div>
  );
}

// Sortable Preview Item Component
function SortablePreviewItem({
  id,
  index,
  specName,
  required,
}: {
  id: string;
  index: number;
  specName: string;
  required: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: 'grab',
  };

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        padding: '0.75rem',
        backgroundColor: isDragging ? '#f0f7f2' : '#f5f5f5',
        borderRadius: '4px',
        fontSize: '0.875rem',
        border: isDragging ? '2px solid #228B22' : '1px solid transparent',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
      }}
    >
      <div
        {...attributes}
        {...listeners}
        style={{
          cursor: 'grab',
          color: '#666',
          fontSize: '1rem',
        }}
        title="Drag to reorder"
      >
        ⋮⋮
      </div>
      <span>
        {index + 1}. {specName} {required && <span style={{ color: 'red' }}>*</span>}
      </span>
    </div>
  );
}

interface Spec {
  id: string;
  name: string;
  type: string;
  description?: string;
  listValues?: string[];
  unitId?: string | null;
}

interface PlanField {
  id?: string;
  specId: string;
  spec?: Spec;
  order: number;
  required: boolean;
  lookupType?: string;
}

interface InspectionPlan {
  id: string;
  name: string;
  commodity?: string;
  controlPoint?: string;
  unitId: string;
  pieceSamples?: number;
  cartonSamples?: number;
  fields: PlanField[];
}

export default function InspectionPlanBuilderPage() {
  const router = useRouter();
  const params = useParams();
  const { translate, translateBatch } = useTranslation();
  const [plan, setPlan] = useState<InspectionPlan | null>(null);
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [populatingDefects, setPopulatingDefects] = useState(false);
  const [defectsPopulated, setDefectsPopulated] = useState(false);
  const [selectedDefectIds, setSelectedDefectIds] = useState<string[]>([]);
  const [applyingPACA, setApplyingPACA] = useState(false);
  const [currentUnitId, setCurrentUnitId] = useState<string | null>(null);
  
  // Form state
  const [name, setName] = useState('');
  const [commodity, setCommodity] = useState('');
  const [controlPoint, setControlPoint] = useState<string>('');
  const [pieceSamples, setPieceSamples] = useState<number | undefined>(undefined);
  const [cartonSamples, setCartonSamples] = useState<number>(5); // Default 5
  const [fields, setFields] = useState<PlanField[]>([]);
  const [showAddField, setShowAddField] = useState(false);
  const [newField, setNewField] = useState<Partial<PlanField>>({
    specId: '',
    required: false,
    order: 0,
  });
  const [loadingSpec, setLoadingSpec] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [specification, setSpecification] = useState<any | null>(null);
  const [defectOrganization, setDefectOrganization] = useState<DefectOrganization | null>(null);
  const [showEditGroups, setShowEditGroups] = useState(false);
  const [hasAutoPopulated, setHasAutoPopulated] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    loadData();
  }, [params.id]);

  // Auto-populate fields from specification when both commodity and controlPoint are set
  useEffect(() => {
    const autoPopulateFromSpecification = async () => {
      // Only auto-populate if both commodity and controlPoint are set
      if (!commodity || !controlPoint || !currentUnitId) {
        return;
      }

      // Don't auto-populate if we're in the middle of loading
      if (loading || loadingSpec || populatingDefects || applyingPACA) {
        return;
      }

      // Don't auto-populate if we've already done it for this commodity/controlPoint combination
      if (hasAutoPopulated) {
        return;
      }

      // If this is an existing plan with fields, don't auto-populate (user is editing)
      // Only auto-populate for new plans or plans without fields
      if (params.id && params.id !== 'new' && fields.length > 0) {
        setHasAutoPopulated(true); // Mark as done to prevent future runs
        return;
      }

      // Check if this is a valid control point
      const validControlPoints = ['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping'];
      if (!validControlPoints.includes(controlPoint)) {
        return;
      }

      try {
        setLoadingSpec(true);
        
        // Load the specification for this commodity and control point
        const spec = await getCommoditySpecification(commodity, controlPoint, currentUnitId);
        
        if (!spec || !spec.defectIds || spec.defectIds.length === 0) {
          setLoadingSpec(false);
          return;
        }

        // Store the specification for reference
        setSpecification(spec);
        
        // Load defect organization if available
        if (spec.metadata?.defectOrganization) {
          setDefectOrganization(spec.metadata.defectOrganization);
        }

        // Get all defects for this commodity
        const defectsResponse = await api.get(`/usda-defects/commodity/${encodeURIComponent(commodity)}`, {
          params: { unitId: currentUnitId },
        });
        const allDefects = defectsResponse.data.data || [];
        
        // Filter to only selected defects from specification
        const selectedDefects = allDefects.filter((d: any) => spec.defectIds.includes(d.id));
        
        if (selectedDefects.length === 0) {
          setLoadingSpec(false);
          return;
        }

        // Sort defects: serious first, then non-serious (using specification organization if available)
        const seriousDefects: any[] = [];
        const nonSeriousDefects: any[] = [];

        if (spec.metadata?.defectOrganization) {
          const seriousIds = spec.metadata.defectOrganization.serious || [];
          const nonSeriousIds = spec.metadata.defectOrganization.nonSerious || [];
          
          selectedDefects.forEach((defect: any) => {
            if (seriousIds.includes(defect.id)) {
              seriousDefects.push(defect);
            } else if (nonSeriousIds.includes(defect.id)) {
              nonSeriousDefects.push(defect);
            } else {
              // Fallback to severity
              if (defect.severity === 'serious' || defect.metadata?.severity === 'serious') {
                seriousDefects.push(defect);
              } else {
                nonSeriousDefects.push(defect);
              }
            }
          });
        } else {
          // Sort by severity
          selectedDefects.forEach((defect: any) => {
            if (defect.severity === 'serious' || defect.metadata?.severity === 'serious') {
              seriousDefects.push(defect);
            } else {
              nonSeriousDefects.push(defect);
            }
          });
        }

        // Combine: serious first, then non-serious
        const sortedDefects = [...seriousDefects, ...nonSeriousDefects];

        // Ensure required specs exist (PO, Load, Shipment, Manifest, Supplier, ERP)
        const requiredSpecsMap = await ensureRequiredSpecs(currentUnitId);
        
        // Get current specs
        const specsResponse = await api.get('/specs');
        const currentSpecs = specsResponse.data.data || [];
        setSpecs(currentSpecs);

        // Build the new fields array
        const newFields: PlanField[] = [];
        let orderOffset = 0;

        // First, add required fields if they don't exist
        const requiredFieldNames = ['Purchase Order', 'Load', 'Shipment', 'Manifest', 'Supplier', 'ERP'];
        const existingFieldNames = fields.map(f => {
          const spec = currentSpecs.find(s => s.id === f.specId);
          return spec?.name || '';
        });

        for (const fieldName of requiredFieldNames) {
          if (!existingFieldNames.includes(fieldName)) {
            const spec = requiredSpecsMap.get(fieldName);
            if (spec) {
              newFields.push({
                specId: spec.id,
                spec: spec,
                order: orderOffset++,
                required: true,
              });
            }
          } else {
            // Keep existing required field
            const existingField = fields.find(f => {
              const spec = currentSpecs.find(s => s.id === f.specId);
              return spec?.name === fieldName;
            });
            if (existingField) {
              newFields.push({
                ...existingField,
                order: orderOffset++,
              });
            }
          }
        }

        // Then, add defect fields
        for (const defect of sortedDefects) {
          // Check if spec already exists
          let spec = currentSpecs.find((s: Spec) => s.name === defect.name && s.type === 'Integer');
          
          if (!spec) {
            // Create spec for this defect
            try {
              const createSpecResponse = await api.post('/specs', {
                name: defect.name,
                type: 'Integer',
                description: `Defect: ${defect.description}. ${defect.metadata?.usdaLimits?.tolerance ? `Limit: ${defect.metadata.usdaLimits.tolerance}` : ''}`,
                unitId: currentUnitId,
              });
              spec = createSpecResponse.data.data;
              
              // Reload specs
              const updatedSpecsResponse = await api.get('/specs');
              const updatedSpecs = updatedSpecsResponse.data.data || [];
              setSpecs(updatedSpecs);
              spec = updatedSpecs.find((s: Spec) => s.id === spec.id);
            } catch (error) {
              console.error(`Error creating spec for defect ${defect.name}:`, error);
              continue;
            }
          }

          // Check if field already exists
          const fieldExists = newFields.some(f => f.specId === spec?.id);
          if (!fieldExists && spec) {
            const isSerious = seriousDefects.includes(defect);
            newFields.push({
              specId: spec.id,
              spec: spec,
              order: orderOffset++,
              required: isSerious, // Serious defects are required
            });
          }
        }

        // Keep any existing fields that aren't defects or required fields
        const defectFieldNames = sortedDefects.map((d: any) => d.name);
        const requiredFieldNamesSet = new Set(requiredFieldNames);
        
        fields.forEach(field => {
          const spec = currentSpecs.find(s => s.id === field.specId);
          if (spec && !defectFieldNames.includes(spec.name) && !requiredFieldNamesSet.has(spec.name)) {
            // This is a custom field, keep it
            newFields.push({
              ...field,
              order: orderOffset++,
            });
          }
        });

        // Reorder all fields
        newFields.forEach((field, i) => {
          field.order = i;
        });

        // Only update if we have new fields to add
        if (newFields.length > fields.length || sortedDefects.length > 0) {
          setFields(newFields);
          setSelectedDefectIds(spec.defectIds);
          setDefectsPopulated(true);
          setHasAutoPopulated(true);
        }

        // Update plan metadata from specification
        if (spec.usGradeStandard) {
          // Note: We don't auto-update these in the form, but they'll be saved from spec
        }
        if (spec.optimumTransitTemp) {
          // Note: We don't auto-update these in the form, but they'll be saved from spec
        }

      } catch (error: any) {
        console.error('Error auto-populating from specification:', error);
        // Don't show error to user, just log it
      } finally {
        setLoadingSpec(false);
      }
    };

    autoPopulateFromSpecification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commodity, controlPoint, currentUnitId]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load specs
      const specsResponse = await api.get('/specs');
      setSpecs(specsResponse.data.data || []);

      // Load plan if editing
      if (params.id && params.id !== 'new') {
        const planResponse = await api.get(`/inspection-plans/${params.id}`);
        const planData = planResponse.data.data;
        setPlan(planData);
        setName(planData.name);
        setCommodity(planData.commodity || '');
        setControlPoint(planData.controlPoint || '');
        setPieceSamples(planData.pieceSamples);
        setCartonSamples(planData.cartonSamples || 5);
        setFields(planData.fields || []);
        setCurrentUnitId(planData.unitId);
        // Mark as auto-populated if plan already has fields (prevents re-population)
        setHasAutoPopulated(planData.fields && planData.fields.length > 0);
      } else {
        // New plan - get user's units to set default unitId
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          if (user.units && user.units.length > 0) {
            setCurrentUnitId(user.units[0].unitId);
          }
        }
      }
    } catch (error: any) {
      console.error('Error loading data:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to load data';
      
      // Provide more specific error messages
      if (error.response?.status === 403) {
        if (errorMessage.includes('Invalid or expired token')) {
          setError('Your session has expired. Please log in again.');
        } else if (errorMessage.includes('Access denied')) {
          setError('You do not have permission to access this resource. Please contact your administrator.');
        } else {
          setError(`Access denied: ${errorMessage}`);
        }
      } else if (error.response?.status === 401) {
        setError('Please log in to continue.');
        router.push('/login');
      } else {
        setError(`Failed to load data: ${errorMessage}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddField = () => {
    if (!newField.specId) {
      alert('Please select a spec');
      return;
    }

    const selectedSpec = specs.find(s => s.id === newField.specId);
    if (!selectedSpec) return;

    const field: PlanField = {
      specId: newField.specId,
      spec: selectedSpec,
      order: fields.length,
      required: newField.required || false,
      lookupType: newField.lookupType,
    };

    setFields([...fields, field]);
    setNewField({ specId: '', required: false, order: 0 });
    setShowAddField(false);
  };

  const handleRemoveField = (index: number) => {
    const newFields = fields.filter((_, i) => i !== index);
    // Reorder
    newFields.forEach((field, i) => {
      field.order = i;
    });
    setFields(newFields);
  };

  const handleMoveField = (fromIndex: number, toIndex: number) => {
    const newFields = arrayMove(fields, fromIndex, toIndex);
    // Reorder
    newFields.forEach((field, i) => {
      field.order = i;
    });
    setFields(newFields);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      // Handle both field list and preview drags
      const isFieldList = active.id.toString().startsWith('field-');
      const isPreview = active.id.toString().startsWith('preview-field-');
      
      if (isFieldList) {
        const oldIndex = fields.findIndex((f, i) => `field-${i}` === active.id);
        const newIndex = fields.findIndex((f, i) => `field-${i}` === over.id);
        if (oldIndex !== -1 && newIndex !== -1) {
          handleMoveField(oldIndex, newIndex);
        }
      } else if (isPreview) {
        const oldIndex = fields.findIndex((f, i) => `preview-field-${i}` === active.id);
        const newIndex = fields.findIndex((f, i) => `preview-field-${i}` === over.id);
        if (oldIndex !== -1 && newIndex !== -1) {
          handleMoveField(oldIndex, newIndex);
        }
      }
    }
  };

  // Set up drag sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleUpdateField = (index: number, updates: Partial<PlanField>) => {
    const newFields = [...fields];
    newFields[index] = { ...newFields[index], ...updates };
    setFields(newFields);
  };

  // Helper function to ensure required specs exist (PO, Load, Shipment, Manifest, Supplier, ERP)
  const ensureRequiredSpecs = async (unitId: string): Promise<Map<string, Spec>> => {
    const requiredSpecs = [
      { name: 'Purchase Order', type: 'Text' as const, description: 'Purchase Order (PO) number' },
      { name: 'Load', type: 'Text' as const, description: 'Load number' },
      { name: 'Shipment', type: 'Text' as const, description: 'Shipment number' },
      { name: 'Manifest', type: 'Text' as const, description: 'Manifest number' },
      { name: 'Supplier', type: 'Text' as const, description: 'Supplier name' },
      { name: 'ERP', type: 'Text' as const, description: 'ERP reference' },
    ];

    const specMap = new Map<string, Spec>();
    const currentSpecs = [...specs];

    for (const reqSpec of requiredSpecs) {
      let spec = currentSpecs.find((s: Spec) => s.name === reqSpec.name && s.type === reqSpec.type);
      
      if (!spec) {
        try {
          const createSpecResponse = await api.post('/specs', {
            name: reqSpec.name,
            type: reqSpec.type,
            description: reqSpec.description,
            unitId: unitId,
          });
          spec = createSpecResponse.data.data;
          currentSpecs.push(spec);
        } catch (error) {
          console.error(`Error creating spec ${reqSpec.name}:`, error);
          // Try to find it in case it was created by another request
          const specsResponse = await api.get('/specs');
          const updatedSpecs = specsResponse.data.data || [];
          setSpecs(updatedSpecs);
          spec = updatedSpecs.find((s: Spec) => s.name === reqSpec.name && s.type === reqSpec.type);
        }
      }
      
      if (spec) {
        specMap.set(reqSpec.name, spec);
      }
    }

    // Update specs state if new ones were created
    if (currentSpecs.length > specs.length) {
      setSpecs(currentSpecs);
    }

    return specMap;
  };

  // Handle defect selection - create specs and fields for selected defects
  // Defects are sorted: serious first, then non-serious
  const handleDefectSelectionChange = async (defectIds: string[], defectOrganization?: { serious: string[]; nonSerious: string[] }) => {
    const unitId = plan?.unitId || currentUnitId;
    if (!commodity || !unitId) return;

    try {
      // Get defect details
      const defectsResponse = await api.get(`/usda-defects/commodity/${encodeURIComponent(commodity)}`, {
        params: { unitId },
      });
      const allDefects = defectsResponse.data.data || [];
      const selectedDefects = allDefects.filter((d: any) => defectIds.includes(d.id));

      // Sort defects: serious first, then non-serious
      const seriousDefects: any[] = [];
      const nonSeriousDefects: any[] = [];

      if (defectOrganization) {
        // Use defect organization from specification if available
        const seriousIds = defectOrganization.serious || [];
        const nonSeriousIds = defectOrganization.nonSerious || [];
        
        selectedDefects.forEach((defect: any) => {
          if (seriousIds.includes(defect.id)) {
            seriousDefects.push(defect);
          } else if (nonSeriousIds.includes(defect.id)) {
            nonSeriousDefects.push(defect);
          } else {
            // Fallback to severity
            if (defect.severity === 'serious' || defect.metadata?.severity === 'serious') {
              seriousDefects.push(defect);
            } else {
              nonSeriousDefects.push(defect);
            }
          }
        });
      } else {
        // Sort by severity
        selectedDefects.forEach((defect: any) => {
          if (defect.severity === 'serious' || defect.metadata?.severity === 'serious') {
            seriousDefects.push(defect);
          } else {
            nonSeriousDefects.push(defect);
          }
        });
      }

      // Combine: serious first, then non-serious
      const sortedDefects = [...seriousDefects, ...nonSeriousDefects];

      // Remove existing defect fields that are no longer selected
      const defectFieldNames = sortedDefects.map((d: any) => d.name);
      const updatedFields = fields.filter(field => {
        const spec = specs.find(s => s.id === field.specId);
        return !spec || !defectFieldNames.includes(spec.name);
      });

      // Create specs and fields for newly selected defects
      const specsResponse = await api.get('/specs');
      const currentSpecs = specsResponse.data.data || [];
      setSpecs(currentSpecs);

      let orderOffset = updatedFields.length;
      for (const defect of sortedDefects) {
        // Check if spec already exists
        let spec = currentSpecs.find((s: Spec) => s.name === defect.name && s.type === 'Integer');
        
        if (!spec) {
          // Create spec for this defect
          try {
            const createSpecResponse = await api.post('/specs', {
              name: defect.name,
              type: 'Integer',
              description: `Defect: ${defect.description}. ${defect.metadata?.usdaLimits?.tolerance ? `Limit: ${defect.metadata.usdaLimits.tolerance}` : ''}`,
              unitId: unitId,
            });
            spec = createSpecResponse.data.data;
            
            // Reload specs
            const updatedSpecsResponse = await api.get('/specs');
            const updatedSpecs = updatedSpecsResponse.data.data || [];
            setSpecs(updatedSpecs);
            spec = updatedSpecs.find((s: Spec) => s.id === spec.id);
          } catch (error) {
            console.error(`Error creating spec for defect ${defect.name}:`, error);
            continue;
          }
        }

        // Check if field already exists
        const fieldExists = updatedFields.some(f => f.specId === spec?.id);
        if (!fieldExists && spec) {
          const isSerious = seriousDefects.includes(defect);
          updatedFields.push({
            specId: spec.id,
            spec: spec,
            order: orderOffset++,
            required: isSerious, // Serious defects are required
          });
        }
      }

      // Reorder all fields
      updatedFields.forEach((field, i) => {
        field.order = i;
      });

      setFields(updatedFields);
    } catch (error) {
      console.error('Error handling defect selection:', error);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Template name is required');
      return;
    }

    if (fields.length === 0) {
      setError('At least one field is required');
      return;
    }

    // Validate that all fields have valid specIds
    const invalidFields = fields.filter(f => !f.specId || !f.specId.trim());
    if (invalidFields.length > 0) {
      setError('Some fields are missing spec information. Please remove and re-add them.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        throw new Error('User not found');
      }
      const user = JSON.parse(userStr);
      
      if (!user.units || user.units.length === 0) {
        throw new Error('No unit assigned to user');
      }

      const unitId = plan?.unitId || currentUnitId || user.units[0].unitId;
      
      if (!unitId) {
        throw new Error('No unit available. Please contact your administrator to assign you to a unit.');
      }

      // Get PACA guidelines if commodity is set
      // First, try to load from commodity specification
      let usGradeStandard: string | undefined;
      let optimumTransitTemp: number | undefined;
      
      // Try to get specification data if available
      if (commodity && currentUnitId) {
        try {
          // If we have a selected group, try to get spec from the first control point in that group
          let specToLoad = null;
          if (selectedGroupId && defectOrganization?.groups) {
            const selectedGroup = defectOrganization.groups.find(g => g.id === selectedGroupId);
            if (selectedGroup && selectedGroup.controlPoints.length > 0) {
              try {
                specToLoad = await getCommoditySpecification(commodity, selectedGroup.controlPoints[0], currentUnitId);
              } catch (error) {
                // Try loading any specification for this commodity
                const specs = await getCommoditySpecifications(commodity, undefined, currentUnitId);
                if (specs && specs.length > 0) {
                  specToLoad = specs[0];
                }
              }
            }
          } else if (controlPoint && ['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping'].includes(controlPoint)) {
            // Fallback to direct control point if available
            try {
              specToLoad = await getCommoditySpecification(commodity, controlPoint, currentUnitId);
            } catch (error) {
              // Try loading any specification for this commodity
              const specs = await getCommoditySpecifications(commodity, undefined, currentUnitId);
              if (specs && specs.length > 0) {
                specToLoad = specs[0];
              }
            }
          } else {
            // Try loading any specification for this commodity
            const specs = await getCommoditySpecifications(commodity, undefined, currentUnitId);
            if (specs && specs.length > 0) {
              specToLoad = specs[0];
            }
          }
          
          if (specToLoad) {
            usGradeStandard = specToLoad.usGradeStandard || undefined;
            optimumTransitTemp = specToLoad.optimumTransitTemp;
          }
        } catch (error) {
          console.log('No specification found, will use PACA guidelines');
        }
      }
      
      // Fallback to PACA guidelines if no specification found
      if (commodity && commodity.trim() !== '' && (!usGradeStandard || !optimumTransitTemp)) {
        try {
          const { planUpdates } = await autoApplyPACASpecs(commodity, fields, specs);
          if (planUpdates.usGradeStandard && !usGradeStandard) {
            usGradeStandard = planUpdates.usGradeStandard;
          }
          if (planUpdates.optimumTransitTemp && !optimumTransitTemp) {
            optimumTransitTemp = planUpdates.optimumTransitTemp;
          }
        } catch (error) {
          console.error('Error getting PACA plan updates:', error);
        }
      }

      // Ensure controlPoint is valid enum or undefined
      let validControlPoint: 'Field' | 'Receiving' | 'PackLine' | 'ColdStorage' | 'Shipping' | undefined = undefined;
      if (controlPoint && ['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping'].includes(controlPoint)) {
        validControlPoint = controlPoint as any;
      }

      const planData = {
        name,
        commodity: commodity && commodity.trim() !== '' ? commodity : undefined,
        controlPoint: validControlPoint,
        unitId,
        usGradeStandard,
        optimumTransitTemp,
        pieceSamples: pieceSamples && pieceSamples > 0 ? pieceSamples : undefined,
        cartonSamples: cartonSamples && cartonSamples > 0 ? cartonSamples : undefined,
        fields: fields.map(f => ({
          specId: f.specId,
          order: f.order,
          required: f.required,
          lookupType: f.lookupType || undefined,
        })),
      };

      console.log('Saving plan with data:', { ...planData, fields: planData.fields.length });
      
      let response;
      if (params.id && params.id !== 'new') {
        // Update existing plan
        response = await api.put(`/inspection-plans/${params.id}`, planData);
      } else {
        // Create new plan
        response = await api.post('/inspection-plans', planData);
      }

      if (response.data.success) {
        router.push(`/inspection-plans/${response.data.data.id}`);
      } else {
        throw new Error(response.data.error || 'Failed to save template');
      }
    } catch (err: any) {
      console.error('Save error:', err);
      const errorMessage = err.response?.data?.error || err.message || 'Failed to save template';
      const errorDetails = err.response?.data?.details;
      
      if (errorDetails && Array.isArray(errorDetails)) {
        // Show validation errors
        setError(`Validation error: ${errorDetails.map((d: any) => d.message || d.path?.join('.')).join(', ')}`);
      } else {
        setError(errorMessage);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navigation />
        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <Trans>Loading...</Trans>
        </div>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <main style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ marginBottom: '2rem' }}>
          <button
            onClick={() => router.back()}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#f5f5f5',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: 'pointer',
              marginBottom: '1rem',
            }}
          >
            ← <Trans>Back</Trans>
          </button>
          <h1>
            {params.id === 'new' ? <Trans>Create Inspection Template</Trans> : <Trans>Edit Inspection Template</Trans>}
          </h1>
        </div>

        {error && (
          <div style={{
            padding: '1rem',
            backgroundColor: '#fee',
            color: 'red',
            borderRadius: '4px',
            marginBottom: '1rem',
          }}>
            {error}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
          {/* Left side - Form */}
          <div>
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              marginBottom: '1.5rem',
            }}>
              <h2 style={{ marginBottom: '1rem' }}><Trans>Template Details</Trans></h2>
              
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  <Trans>Template Name</Trans> *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                  }}
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  <Trans>Commodity</Trans>
                </label>
                <CommoditySelector
                  value={commodity}
                  onChange={async (newCommodity) => {
                    setCommodity(newCommodity);
                    setDefectsPopulated(false);
                    setSelectedDefectIds([]);
                    setSelectedGroupId(null);
                    setSpecification(null);
                    setDefectOrganization(null);
                    setControlPoint('');
                    setHasAutoPopulated(false);
                    
                    // Step 1: First populate USDA defects
                    // Step 2: Then apply PACA guidelines
                    // Step 3: Load specifications to get control point groups
                    const unitId = plan?.unitId || currentUnitId;
                    if (newCommodity && newCommodity.trim() !== '' && unitId) {
                      try {
                        // STEP 1: Auto-populate USDA defects FIRST
                        setPopulatingDefects(true);
                        try {
                          const result = await populateUSDADefects(newCommodity, unitId);
                          console.log(`✅ Populated ${result.defectsCreated} USDA defects in ${result.groupsCreated} groups`);
                          
                          // Check if defects exist (either newly created or already in DB)
                          const defectsResponse = await api.get(`/usda-defects/commodity/${encodeURIComponent(newCommodity)}`, {
                            params: { unitId },
                          });
                          const existingDefects = defectsResponse.data.data || [];
                          
                          if (existingDefects.length > 0) {
                            setDefectsPopulated(true);
                            console.log(`✅ Found ${existingDefects.length} USDA defects for ${newCommodity}`);
                          } else {
                            setDefectsPopulated(false);
                            console.warn(`⚠️ No defects found for ${newCommodity}`);
                          }
                        } catch (defectError: any) {
                          console.error('Error populating USDA defects:', defectError);
                          // Try to check if defects already exist even if populate failed
                          try {
                            const defectsResponse = await api.get(`/usda-defects/commodity/${encodeURIComponent(newCommodity)}`, {
                              params: { unitId },
                            });
                            const existingDefects = defectsResponse.data.data || [];
                            if (existingDefects.length > 0) {
                              setDefectsPopulated(true);
                              console.log(`✅ Found ${existingDefects.length} existing defects for ${newCommodity}`);
                            }
                          } catch (checkError) {
                            console.error('Error checking existing defects:', checkError);
                          }
                        } finally {
                          setPopulatingDefects(false);
                        }

                        // STEP 2: Then auto-apply PACA specs
                        setApplyingPACA(true);
                        try {
                          const { newFields: pacaFields, planUpdates } = await autoApplyPACASpecs(
                            newCommodity,
                            fields,
                            specs
                          );
                          
                          if (pacaFields.length > 0) {
                            // Reload specs to get newly created ones
                            const specsResponse = await api.get('/specs');
                            const updatedSpecs = specsResponse.data.data || [];
                            setSpecs(updatedSpecs);
                            
                            // Add new fields with proper order
                            const updatedFields = [...fields];
                            pacaFields.forEach((field, idx) => {
                              field.order = fields.length + idx;
                              const spec = updatedSpecs.find((s: Spec) => s.id === field.specId) || field.spec;
                              if (spec) {
                                updatedFields.push({ ...field, spec });
                              }
                            });
                            setFields(updatedFields);
                          }
                        } catch (error) {
                          console.error('Error auto-applying PACA specs:', error);
                        } finally {
                          setApplyingPACA(false);
                        }
                        
                        // STEP 3: Load specifications to get control point groups
                        setLoadingSpec(true);
                        try {
                          const specs = await getCommoditySpecifications(newCommodity, undefined, unitId);
                          if (specs && specs.length > 0) {
                            // Use the first specification (they should all have the same groups)
                            const spec = specs[0];
                            setSpecification(spec);
                            
                            if (spec.metadata?.defectOrganization) {
                              setDefectOrganization(spec.metadata.defectOrganization);
                            }
                          }
                        } catch (error) {
                          console.log('No specifications found for this commodity');
                        } finally {
                          setLoadingSpec(false);
                        }
                      } catch (error) {
                        console.error('Error processing commodity:', error);
                      }
                    }
                  }}
                  unitId={plan?.unitId || currentUnitId || undefined}
                />
                {populatingDefects && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Step 1: Loading USDA defects...</Trans>
                  </div>
                )}
                {applyingPACA && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Step 2: Applying USDA PACA guidelines...</Trans>
                  </div>
                )}
                {defectsPopulated && !populatingDefects && !applyingPACA && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#228B22' }}>
                    ✓ <Trans>USDA defects loaded. PACA guidelines applied.</Trans>
                  </div>
                )}
                {commodity && commodity.trim() !== '' && (
                  <div style={{ marginTop: '1rem' }}>
                    <PACASpecsPreview
                      commodity={commodity}
                      onApply={async (guidelines) => {
                        try {
                          setApplyingPACA(true);
                          const { newFields: pacaFields } = await autoApplyPACASpecs(
                            commodity,
                            fields,
                            specs
                          );
                          
                          if (pacaFields.length > 0) {
                            // Reload specs to get newly created ones
                            const specsResponse = await api.get('/specs');
                            const updatedSpecs = specsResponse.data.data || [];
                            setSpecs(updatedSpecs);
                            
                            const updatedFields = [...fields];
                            pacaFields.forEach((field, idx) => {
                              field.order = fields.length + idx;
                              const spec = updatedSpecs.find((s: Spec) => s.id === field.specId) || field.spec;
                              if (spec) {
                                updatedFields.push({ ...field, spec });
                              }
                            });
                            setFields(updatedFields);
                          }
                        } catch (error) {
                          console.error('Error applying PACA specs:', error);
                        } finally {
                          setApplyingPACA(false);
                        }
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Direct Control Point Selection (Alternative to Group Selection) */}
              {commodity && currentUnitId && !defectOrganization && (
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    <Trans>Control Point</Trans>
                  </label>
                  <select
                    value={controlPoint}
                    onChange={async (e) => {
                      const newControlPoint = e.target.value;
                      setControlPoint(newControlPoint);
                      setHasAutoPopulated(false); // Reset to allow auto-population
                      setSelectedGroupId(null);
                      
                      // Auto-populate will be triggered by the useEffect
                    }}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '1rem',
                    }}
                  >
                    <option value=""><Trans>Select Control Point</Trans></option>
                    {CONTROL_POINTS.map(cp => (
                      <option key={cp} value={cp}><Trans>{cp}</Trans></option>
                    ))}
                  </select>
                  {loadingSpec && (
                    <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#228B22' }}>
                      <Trans>Loading specification and auto-populating fields from specification...</Trans>
                    </div>
                  )}
                  {hasAutoPopulated && !loadingSpec && (
                    <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#228B22' }}>
                      ✓ <Trans>Fields auto-populated from specification. You can modify and rearrange them below.</Trans>
                    </div>
                  )}
                </div>
              )}

              {/* Control Point Group Selection */}
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  <Trans>Control Point Group</Trans>
                </label>
                {commodity && currentUnitId ? (
                  <>
                    {loadingSpec ? (
                      <div style={{ fontSize: '0.875rem', color: '#666' }}>
                        <Trans>Loading specification groups...</Trans>
                      </div>
                    ) : defectOrganization ? (
                      <>
                        {defectOrganization.useSingleGroup ? (
                          <div style={{
                            padding: '1rem',
                            backgroundColor: '#f5f5f5',
                            borderRadius: '4px',
                            border: '1px solid #ddd',
                            marginBottom: '0.5rem',
                          }}>
                            <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>
                              <Trans>All Control Points</Trans>
                            </div>
                            <div style={{ fontSize: '0.875rem', color: '#666' }}>
                              <Trans>Same defects for all control points</Trans>
                            </div>
                            <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                              <Trans>Includes:</Trans> Field, Receiving, PackLine, ColdStorage, Shipping
                            </div>
                          </div>
                        ) : defectOrganization.groups && defectOrganization.groups.length > 0 ? (
                          <select
                            value={selectedGroupId || ''}
                            onChange={async (e) => {
                              const groupId = e.target.value;
                              setSelectedGroupId(groupId);
                              
                              if (groupId && defectOrganization.groups) {
                                const selectedGroup = defectOrganization.groups.find(g => g.id === groupId);
                                if (selectedGroup) {
                                  // Set control point to first in group for database compatibility
                                  setControlPoint(selectedGroup.controlPoints[0] || '');
                                  setHasAutoPopulated(false); // Reset to allow auto-population
                                  
                                  // Step 1: Ensure required specs exist (PO, Load, Shipment, Manifest, Supplier, ERP)
                                  const requiredSpecsMap = await ensureRequiredSpecs(currentUnitId!);
                                  
                                  // Step 2: Add required fields if they don't exist
                                  const requiredFieldNames = ['Purchase Order', 'Load', 'Shipment', 'Manifest', 'Supplier', 'ERP'];
                                  const existingFieldNames = fields.map(f => {
                                    const spec = specs.find(s => s.id === f.specId);
                                    return spec?.name || '';
                                  });
                                  
                                  const newRequiredFields: PlanField[] = [];
                                  let orderOffset = fields.length;
                                  
                                  for (const fieldName of requiredFieldNames) {
                                    if (!existingFieldNames.includes(fieldName)) {
                                      const spec = requiredSpecsMap.get(fieldName);
                                      if (spec) {
                                        newRequiredFields.push({
                                          specId: spec.id,
                                          spec: spec,
                                          order: orderOffset++,
                                          required: true, // All required fields are mandatory
                                        });
                                      }
                                    }
                                  }
                                  
                                  if (newRequiredFields.length > 0) {
                                    setFields([...fields, ...newRequiredFields]);
                                  }
                                  
                                  // Step 3: Load defects for this group
                                  const groupDefectIds = [
                                    ...selectedGroup.defectOrganization.serious,
                                    ...selectedGroup.defectOrganization.nonSerious,
                                  ];
                                  
                                  if (groupDefectIds.length > 0) {
                                    setSelectedDefectIds(groupDefectIds);
                                    await handleDefectSelectionChange(groupDefectIds, {
                                      serious: selectedGroup.defectOrganization.serious,
                                      nonSerious: selectedGroup.defectOrganization.nonSerious,
                                    });
                                  }
                                }
                              }
                            }}
                            style={{
                              width: '100%',
                              padding: '0.75rem',
                              border: '1px solid #ddd',
                              borderRadius: '4px',
                              fontSize: '1rem',
                              marginBottom: '0.5rem',
                            }}
                          >
                            <option value=""><Trans>Select Control Point Group</Trans></option>
                            {defectOrganization.groups.map(group => (
                              <option key={group.id} value={group.id}>
                                {group.name}
                              </option>
                            ))}
                          </select>
                        ) : null}
                        
                        {selectedGroupId && defectOrganization.groups && (
                          <div style={{
                            padding: '1rem',
                            backgroundColor: '#e8f5e9',
                            borderRadius: '4px',
                            border: '1px solid #c8e6c9',
                            marginTop: '0.5rem',
                          }}>
                            {(() => {
                              const selectedGroup = defectOrganization.groups?.find(g => g.id === selectedGroupId);
                              if (selectedGroup) {
                                return (
                                  <>
                                    <div style={{ fontWeight: '600', marginBottom: '0.5rem', color: '#2e7d32' }}>
                                      {selectedGroup.name}
                                    </div>
                                    <div style={{ fontSize: '0.875rem', color: '#1b5e20', marginBottom: '0.5rem' }}>
                                      <Trans>Control Points in this group:</Trans>
                                    </div>
                                    <div style={{ fontSize: '0.875rem', color: '#1b5e20' }}>
                                      {selectedGroup.controlPoints.map((cp, idx) => (
                                        <span key={cp}>
                                          {idx > 0 && ', '}
                                          <Trans>{cp}</Trans>
                                        </span>
                                      ))}
                                    </div>
                                  </>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        )}
                        
                        <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                          <button
                            onClick={() => setShowEditGroups(true)}
                            style={{
                              padding: '0.5rem 1rem',
                              backgroundColor: '#fff',
                              color: '#228B22',
                              border: '1px solid #228B22',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '0.875rem',
                            }}
                          >
                            <Trans>Edit Groups</Trans>
                          </button>
                        </div>
                        
                        {/* Edit Groups Dialog */}
                        {showEditGroups && specification && defectOrganization && (
                          <div style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'rgba(0, 0, 0, 0.5)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 1000,
                          }}>
                            <div style={{
                              backgroundColor: '#fff',
                              borderRadius: '8px',
                              padding: '2rem',
                              maxWidth: '800px',
                              width: '90%',
                              maxHeight: '90vh',
                              overflow: 'auto',
                            }}>
                              <h2 style={{ marginBottom: '1.5rem' }}>
                                <Trans>Edit Control Point Groups</Trans>
                              </h2>
                              <p style={{ marginBottom: '1.5rem', fontSize: '0.875rem', color: '#666' }}>
                                <Trans>Editing groups will update the specification and affect all inspection templates using this commodity.</Trans>
                              </p>
                              
                              {/* This would use SpecificationDefectSelector component for editing groups */}
                              {/* For now, show a message to edit in specifications page */}
                              <div style={{
                                padding: '1rem',
                                backgroundColor: '#fff3cd',
                                borderRadius: '4px',
                                border: '1px solid #ffc107',
                                marginBottom: '1.5rem',
                              }}>
                                <p style={{ fontSize: '0.875rem', color: '#856404' }}>
                                  <Trans>To edit control point groups, please go to the Specifications page and edit the specification for this commodity.</Trans>
                                </p>
                                <button
                                  onClick={() => {
                                    router.push(`/specifications/${specification.id}`);
                                  }}
                                  style={{
                                    marginTop: '0.5rem',
                                    padding: '0.5rem 1rem',
                                    backgroundColor: '#228B22',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    fontSize: '0.875rem',
                                  }}
                                >
                                  <Trans>Go to Specification</Trans>
                                </button>
                              </div>
                              
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                <button
                                  onClick={() => setShowEditGroups(false)}
                                  style={{
                                    padding: '0.5rem 1rem',
                                    backgroundColor: '#f5f5f5',
                                    border: '1px solid #ddd',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    fontSize: '0.875rem',
                                  }}
                                >
                                  <Trans>Close</Trans>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ fontSize: '0.875rem', color: '#666', padding: '1rem', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
                        <Trans>No specification found. Please create a specification first to define control point groups.</Trans>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Please select a commodity first</Trans>
                  </div>
                )}
              </div>

              {/* Sample Count Configuration */}
              <div style={{ marginTop: '1.5rem' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', fontWeight: '600' }}>
                  <Trans>Sample Configuration</Trans>
                </h3>
                
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    <Trans>Piece Samples</Trans>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={pieceSamples || ''}
                    onChange={(e) => setPieceSamples(e.target.value ? parseInt(e.target.value) : undefined)}
                    placeholder="Number of piece samples"
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '1rem',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    <Trans>Carton Samples</Trans> (Box/Bag)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={cartonSamples}
                    onChange={(e) => setCartonSamples(parseInt(e.target.value) || 5)}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '1rem',
                    }}
                  />
                  <div style={{ marginTop: '0.25rem', fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Default: 5</Trans>
                  </div>
                </div>
              </div>
            </div>

            {/* Defect Selector - Step 3: Show after defects are populated and PACA is applied */}
            {commodity && commodity.trim() !== '' && (plan?.unitId || currentUnitId) && defectsPopulated && !populatingDefects && !applyingPACA && (
              <div style={{
                backgroundColor: '#fff',
                borderRadius: '8px',
                padding: '1.5rem',
                border: '1px solid #e0e0e0',
                marginTop: '1.5rem',
              }}>
                <h2 style={{ marginBottom: '1rem' }}>
                  <Trans>Step 3: Select Defects to Include</Trans>
                </h2>
                <DefectSelector
                  commodity={commodity}
                  unitId={plan?.unitId || currentUnitId!}
                  selectedDefectIds={selectedDefectIds}
                  onSelectionChange={async (defectIds) => {
                    setSelectedDefectIds(defectIds);
                    // Try to get defect organization from specification if available
                    let defectOrg: { serious: string[]; nonSerious: string[] } | undefined;
                    if (commodity && controlPoint && currentUnitId) {
                      try {
                        const spec = await getCommoditySpecification(commodity, controlPoint, currentUnitId);
                        if (spec?.metadata?.defectOrganization) {
                          defectOrg = spec.metadata.defectOrganization;
                        }
                      } catch (error) {
                        // Ignore - will use severity-based sorting
                      }
                    }
                    await handleDefectSelectionChange(defectIds, defectOrg);
                  }}
                />
              </div>
            )}

            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              marginTop: '1.5rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h2 style={{ marginBottom: '0.25rem' }}><Trans>Fields</Trans></h2>
                  {hasAutoPopulated && (
                    <div style={{ fontSize: '0.875rem', color: '#666' }}>
                      <Trans>Fields are pre-populated from the specification. Drag to reorder, or add/remove fields as needed.</Trans>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setShowAddField(!showAddField)}
                  style={{
                    padding: '0.5rem 1rem',
                    backgroundColor: '#007AFF',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  + <Trans>Add Field</Trans>
                </button>
              </div>

              {showAddField && (
                <div style={{
                  padding: '1rem',
                  backgroundColor: '#f5f5f5',
                  borderRadius: '4px',
                  marginBottom: '1rem',
                }}>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Spec</Trans> *
                    </label>
                    <select
                      value={newField.specId}
                      onChange={(e) => setNewField({ ...newField, specId: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                      }}
                    >
                      <option value=""><Trans>Select Spec</Trans></option>
                      {specs.map(spec => (
                        <option key={spec.id} value={spec.id}>
                          {spec.name} ({spec.type})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <input
                        type="checkbox"
                        checked={newField.required}
                        onChange={(e) => setNewField({ ...newField, required: e.target.checked })}
                      />
                      <span style={{ fontSize: '0.875rem' }}><Trans>Required</Trans></span>
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={handleAddField}
                      style={{
                        padding: '0.5rem 1rem',
                        backgroundColor: '#007AFF',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '0.875rem',
                      }}
                    >
                      <Trans>Add</Trans>
                    </button>
                    <button
                      onClick={() => {
                        setShowAddField(false);
                        setNewField({ specId: '', required: false, order: 0 });
                      }}
                      style={{
                        padding: '0.5rem 1rem',
                        backgroundColor: '#f5f5f5',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '0.875rem',
                      }}
                    >
                      <Trans>Cancel</Trans>
                    </button>
                  </div>
                </div>
              )}

              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={fields.map((_, i) => `field-${i}`)}
                  strategy={verticalListSortingStrategy}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {fields.map((field, index) => (
                      <SortableFieldItem
                        key={`field-${index}`}
                        id={`field-${index}`}
                        field={field}
                        index={index}
                        spec={specs.find(s => s.id === field.specId) || field.spec}
                        onRemove={() => handleRemoveField(index)}
                        onUpdateRequired={(required) => handleUpdateField(index, { required })}
                        onMoveUp={index > 0 ? () => handleMoveField(index, index - 1) : undefined}
                        onMoveDown={index < fields.length - 1 ? () => handleMoveField(index, index + 1) : undefined}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              {fields.length === 0 && (
                <p style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
                  <Trans>No fields added yet</Trans>
                </p>
              )}
            </div>
          </div>

          {/* Right side - Preview */}
          <div>
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              position: 'sticky',
              top: '2rem',
            }}>
              <h2 style={{ marginBottom: '1rem' }}><Trans>Preview</Trans></h2>
              
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>
                  {name || <Trans>Template Name</Trans>}
                </div>
                {commodity && (
                  <div style={{ fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Commodity</Trans>: {commodity}
                  </div>
                )}
                {selectedGroupId && defectOrganization?.groups ? (
                  (() => {
                    const selectedGroup = defectOrganization.groups.find(g => g.id === selectedGroupId);
                    if (selectedGroup) {
                      return (
                        <>
                          <div style={{ fontSize: '0.875rem', color: '#666' }}>
                            <Trans>Control Point Group</Trans>: {selectedGroup.name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#999', marginTop: '0.25rem' }}>
                            {selectedGroup.controlPoints.map((cp, idx) => (
                              <span key={cp}>
                                {idx > 0 && ', '}
                                <Trans>{cp}</Trans>
                              </span>
                            ))}
                          </div>
                        </>
                      );
                    }
                    return null;
                  })()
                ) : controlPoint ? (
                  <div style={{ fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Control Point</Trans>: {controlPoint}
                  </div>
                ) : null}
                {pieceSamples && (
                  <div style={{ fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Piece Samples</Trans>: {pieceSamples}
                  </div>
                )}
                {cartonSamples && (
                  <div style={{ fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Carton Samples</Trans>: {cartonSamples}
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid #e0e0e0', paddingTop: '1rem' }}>
                <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>
                  <Trans>Fields</Trans> ({fields.length})
                </div>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={fields.map((_, i) => `preview-field-${i}`)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {fields.map((field, index) => {
                        const spec = specs.find(s => s.id === field.specId) || field.spec;
                        return (
                          <SortablePreviewItem
                            key={`preview-field-${index}`}
                            id={`preview-field-${index}`}
                            index={index}
                            specName={spec?.name || 'Unknown'}
                            required={field.required}
                          />
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            </div>
          </div>
        </div>

        <div style={{
          marginTop: '2rem',
          padding: '1.5rem',
          backgroundColor: '#fff',
          borderRadius: '8px',
          border: '1px solid #e0e0e0',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '1rem',
        }}>
          <button
            onClick={() => router.back()}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#f5f5f5',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            <Trans>Cancel</Trans>
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#007AFF',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.6 : 1,
              fontWeight: '600',
            }}
          >
            {saving ? <Trans>Saving...</Trans> : <Trans>Save Template</Trans>}
          </button>
        </div>
      </main>
    </>
  );
}

