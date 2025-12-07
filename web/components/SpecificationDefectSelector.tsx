'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  DragOverEvent,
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
import { getUSDADefectsForCommodity } from '@/lib/usdaDefects';
import { getAvailableDefects, createDefect, updateDefect, deleteDefect, type FreshProduceDefect } from '@/lib/freshProduceDefects';
import Trans from './Trans';

interface Defect {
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
    code?: string;
    inspection_notes?: string;
    commodity_specs_source?: string;
    us_standard_section?: string;
    commodity_specific?: boolean;
  };
}

export interface ControlPointGroup {
  id: string; // Unique ID for this group
  name: string; // User-defined name (e.g., "Receiving & PackLine")
  controlPoints: string[]; // Array of ControlPoint enum values
  defectOrganization: {
    serious: string[]; // Ordered defect IDs
    nonSerious: string[]; // Ordered defect IDs
  };
}

export interface DefectOrganization {
  groups: ControlPointGroup[]; // Array of control point groups
  useSingleGroup: boolean; // If true, use same defects for all control points
  singleGroupDefects?: {
    serious: string[];
    nonSerious: string[];
  };
}

interface SpecificationDefectSelectorProps {
  commodity: string;
  unitId: string;
  defectOrganization: DefectOrganization;
  onOrganizationChange: (organization: DefectOrganization) => void;
}

interface SortableDefectItemProps {
  id: string;
  defect: Defect;
  isSelected: boolean;
  onToggle: () => void;
  isOver?: boolean;
  showMoveToSeriousToggle?: boolean;
  onMoveToSerious?: () => void;
  onMoveToNonSerious?: () => void;
  isMovedToSerious?: boolean;
  section: 'serious' | 'nonSerious';
  onEdit?: (defect: Defect) => void;
  onDelete?: (defectId: string) => void;
}

// Sortable Defect Item Component
function SortableDefectItem({
  id,
  defect,
  isSelected,
  onToggle,
  isOver,
  showMoveToSeriousToggle,
  onMoveToSerious,
  onMoveToNonSerious,
  isMovedToSerious,
  section,
  onEdit,
  onDelete,
}: SortableDefectItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: id,
    data: {
      type: 'defect',
      defect: defect,
      section: section,
    }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isDecay = defect.name.toLowerCase().includes('decay') || 
                  defect.group.toLowerCase().includes('decay');
  const isSerious = defect.severity === 'serious' || isDecay;
  
  // Determine color scheme - anything in serious section should be red
  const borderColor = section === 'serious'
    ? '#d32f2f' // Red for all serious defects
    : '#228B22'; // Green for non-serious
  
  const backgroundColor = section === 'serious'
    ? '#ffebee' // Light red background for serious
    : '#e8f5e9'; // Light green background for non-serious

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.75rem',
        padding: '0.75rem',
        border: `2px solid ${isDragging 
          ? '#007AFF' 
          : isOver
            ? '#007AFF'
            : isSelected 
              ? borderColor
              : '#e0e0e0'}`,
        borderRadius: '4px',
        cursor: isDragging ? 'grabbing' : 'grab',
        marginBottom: '0.5rem',
        opacity: isDragging ? 0.5 : isOver ? 0.8 : 1,
        boxShadow: isDragging 
          ? '0 4px 12px rgba(0, 0, 0, 0.15)' 
          : isOver 
            ? '0 2px 8px rgba(0, 122, 255, 0.3)'
            : 'none',
        backgroundColor: isOver 
          ? (section === 'serious' ? '#e3f2fd' : '#e8f5e9')
          : isSelected 
            ? backgroundColor
            : '#fafafa',
        transition: isDragging ? 'none' : 'all 0.2s ease',
      }}
    >
      <div
        {...attributes}
        {...listeners}
        style={{
          cursor: 'grab',
          padding: '0.25rem',
          display: 'flex',
          alignItems: 'center',
          color: '#666',
          userSelect: 'none',
        }}
        title="Drag to reorder"
      >
        ⋮⋮
      </div>
      <input
        type="checkbox"
        checked={isSelected}
        onChange={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ 
          marginTop: '0.25rem', 
          cursor: 'pointer',
          pointerEvents: 'auto',
        }}
      />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: '600', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {defect.name}
          <span style={{ 
            fontSize: '0.75rem', 
            color: '#666',
            fontWeight: 'normal'
          }}>
            ({defect.group})
          </span>
        </div>
        <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.25rem' }}>
          {defect.description}
        </div>
        {defect.metadata?.usdaLimits && (
          <div style={{ fontSize: '0.75rem', color: '#888', fontStyle: 'italic', marginBottom: '0.25rem' }}>
            {defect.metadata.usdaLimits.tolerance && (
              <span>Limit: {defect.metadata.usdaLimits.tolerance}</span>
            )}
            {defect.metadata.usdaLimits.maxPercent !== undefined && (
              <span>Max: {defect.metadata.usdaLimits.maxPercent}%</span>
            )}
          </div>
        )}
        {defect.metadata?.code && (
          <div style={{ fontSize: '0.75rem', color: '#666', marginBottom: '0.25rem' }}>
            <strong>Code:</strong> {defect.metadata.code}
          </div>
        )}
        {defect.metadata?.inspection_notes && (
          <div style={{ 
            fontSize: '0.875rem', 
            color: '#228B22', 
            marginTop: '0.5rem',
            padding: '0.5rem',
            backgroundColor: '#f0f9f0',
            borderRadius: '4px',
            border: '1px solid #c8e6c9'
          }}>
            <strong style={{ display: 'block', marginBottom: '0.25rem' }}>
              <Trans>Inspection Notes:</Trans>
            </strong>
            {defect.metadata.inspection_notes}
          </div>
        )}
        {defect.metadata?.commodity_specs_source && (
          <div style={{ fontSize: '0.75rem', color: '#888', marginTop: '0.25rem', fontStyle: 'italic' }}>
            <Trans>Source:</Trans> {defect.metadata.commodity_specs_source}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'nowrap', alignItems: 'center' }}>
        {showMoveToSeriousToggle && onMoveToSerious && section === 'nonSerious' && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMoveToSerious();
            }}
            style={{
              padding: '0.375rem 0.875rem',
              fontSize: '0.75rem',
              fontWeight: '500',
              backgroundColor: '#fff',
              color: '#d32f2f',
              border: '1px solid #d32f2f',
              borderRadius: '9999px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#d32f2f';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fff';
              e.currentTarget.style.color = '#d32f2f';
            }}
            title="Move to Serious Defects"
          >
            <Trans>Move to Serious</Trans>
          </button>
        )}
        {section === 'serious' && onMoveToNonSerious && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMoveToNonSerious();
            }}
            style={{
              padding: '0.375rem 0.875rem',
              fontSize: '0.75rem',
              fontWeight: '500',
              backgroundColor: '#fff',
              color: '#228B22',
              border: '1px solid #228B22',
              borderRadius: '9999px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#228B22';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#fff';
              e.currentTarget.style.color = '#228B22';
            }}
            title="Move to Non-Serious Defects"
          >
            <Trans>Move to Non-Serious</Trans>
          </button>
        )}
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(defect);
            }}
            style={{
              padding: '0.375rem 0.875rem',
              fontSize: '0.75rem',
              fontWeight: '500',
              backgroundColor: '#007AFF',
              color: 'white',
              border: 'none',
              borderRadius: '9999px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#0056b3';
              e.currentTarget.style.transform = 'scale(1.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#007AFF';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            title="Edit Defect"
          >
            <Trans>Edit</Trans>
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(defect.id);
            }}
            style={{
              padding: '0.375rem 0.875rem',
              fontSize: '0.75rem',
              fontWeight: '500',
              backgroundColor: '#d32f2f',
              color: 'white',
              border: 'none',
              borderRadius: '9999px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#b71c1c';
              e.currentTarget.style.transform = 'scale(1.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#d32f2f';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            title="Delete Defect"
          >
            <Trans>Delete</Trans>
          </button>
        )}
      </div>
    </div>
  );
}

export default function SpecificationDefectSelector({
  commodity,
  unitId,
  defectOrganization,
  onOrganizationChange,
}: SpecificationDefectSelectorProps) {
  const [defects, setDefects] = useState<Defect[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  
  const CONTROL_POINTS = ['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping'] as const;
  
  // Initialize defect organization structure if needed
  useEffect(() => {
    if (!defectOrganization.groups || defectOrganization.groups.length === 0) {
      if (defectOrganization.useSingleGroup === undefined) {
        // Initialize with single group mode
        onOrganizationChange({
          useSingleGroup: true,
          groups: [],
          singleGroupDefects: {
            serious: [],
            nonSerious: [],
          },
        });
      }
    }
  }, [defectOrganization]);

  const [controlPointGroups, setControlPointGroups] = useState<ControlPointGroup[]>(
    defectOrganization.groups || []
  );
  const [useSingleGroup, setUseSingleGroup] = useState<boolean>(
    defectOrganization.useSingleGroup !== undefined ? defectOrganization.useSingleGroup : true
  );
  const [activeGroupId, setActiveGroupId] = useState<string | null>(
    defectOrganization.groups && defectOrganization.groups.length > 0 
      ? defectOrganization.groups[0].id 
      : null
  );

  // Get current defect organization based on mode
  const getCurrentDefectOrg = (): { serious: string[]; nonSerious: string[] } => {
    if (useSingleGroup) {
      return defectOrganization.singleGroupDefects || { serious: [], nonSerious: [] };
    } else {
      const activeGroup = controlPointGroups.find(g => g.id === activeGroupId);
      return activeGroup?.defectOrganization || { serious: [], nonSerious: [] };
    }
  };

  // Update current defect organization
  const updateCurrentDefectOrg = (org: { serious: string[]; nonSerious: string[] }) => {
    if (useSingleGroup) {
      onOrganizationChange({
        ...defectOrganization,
        useSingleGroup: true,
        singleGroupDefects: org,
      });
    } else {
      const updatedGroups = controlPointGroups.map(g => 
        g.id === activeGroupId 
          ? { ...g, defectOrganization: org }
          : g
      );
      setControlPointGroups(updatedGroups);
      onOrganizationChange({
        ...defectOrganization,
        useSingleGroup: false,
        groups: updatedGroups,
      });
    }
  };
  const [showAddDefectModal, setShowAddDefectModal] = useState(false);
  const [addDefectSection, setAddDefectSection] = useState<'serious' | 'nonSerious' | null>(null);
  const [availableDefects, setAvailableDefects] = useState<FreshProduceDefect[]>([]);
  const [loadingAvailableDefects, setLoadingAvailableDefects] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCustomDefectForm, setShowCustomDefectForm] = useState(false);
  const [customDefect, setCustomDefect] = useState({
    name: '',
    description: '',
    group: '',
    code: '',
    inspection_notes: '',
    severity: 'serious' as 'serious' | 'non-serious' | 'minor',
  });
  const [editingDefect, setEditingDefect] = useState<Defect | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    if (commodity && unitId) {
      loadDefects();
    }
  }, [commodity, unitId]);

  const loadAvailableDefects = async () => {
    setLoadingAvailableDefects(true);
    try {
      const data = await getAvailableDefects(commodity);
      setAvailableDefects(data);
    } catch (err: any) {
      console.error('Error loading available defects:', err);
    } finally {
      setLoadingAvailableDefects(false);
    }
  };

  const handleEditDefect = (defect: Defect) => {
    setEditingDefect(defect);
    setCustomDefect({
      name: defect.name,
      description: defect.description || '',
      group: defect.group,
      code: (defect.metadata as any)?.code || '',
      inspection_notes: (defect.metadata as any)?.inspection_notes || '',
      severity: ((defect.metadata as any)?.severity || defect.severity || 'non-serious') as 'serious' | 'non-serious' | 'minor',
    });
    setShowAddDefectModal(true);
    setShowCustomDefectForm(true);
    setAddDefectSection(null); // Don't set section when editing
  };

  const handleDeleteDefect = (defectId: string) => {
    setShowDeleteConfirm(defectId);
  };

  const confirmDeleteDefect = async (defectId: string) => {
    try {
      await deleteDefect(defectId);
      
      // Remove from organization
      const currentOrg = getCurrentDefectOrg();
      const updatedOrg = {
        serious: currentOrg.serious.filter(id => id !== defectId),
        nonSerious: currentOrg.nonSerious.filter(id => id !== defectId),
      };
      updateCurrentDefectOrg(updatedOrg);
      
      // Reload defects
      await loadDefects();
      
      setShowDeleteConfirm(null);
    } catch (err: any) {
      console.error('Error deleting defect:', err);
      alert(err.response?.data?.error || 'Failed to delete defect');
    }
  };

  const loadDefects = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getUSDADefectsForCommodity(commodity, unitId);
      setDefects(data);
      
      // Auto-organize if organization is empty
      const currentOrg = getCurrentDefectOrg();
      if (currentOrg && currentOrg.serious.length === 0 && currentOrg.nonSerious.length === 0) {
        const decayDefects = data.filter(d => 
          d.name.toLowerCase().includes('decay') || 
          d.group.toLowerCase().includes('decay')
        );
        const seriousDefects = data.filter(d => 
          d.severity === 'serious' || 
          d.name.toLowerCase().includes('decay') || 
          d.group.toLowerCase().includes('decay')
        );
        const nonSeriousDefects = data.filter(d => 
          d.severity !== 'serious' && 
          !d.name.toLowerCase().includes('decay') && 
          !d.group.toLowerCase().includes('decay')
        );
        
        updateCurrentDefectOrg({
          serious: seriousDefects.map(d => d.id),
          nonSerious: nonSeriousDefects.map(d => d.id),
        });
      }
      // Note: We no longer auto-move decay defects - all defects are user-controlled suggestions
    } catch (err: any) {
      console.error('Error loading defects:', err);
      setError(err.message || 'Failed to load defects');
    } finally {
      setLoading(false);
    }
  };

  // Helper functions
  const isDecayDefect = (defect: Defect): boolean => {
    return defect.name.toLowerCase().includes('decay') || 
           defect.group.toLowerCase().includes('decay');
  };

  const getDecayDefectIds = (): string[] => {
    return defects.filter(isDecayDefect).map(d => d.id);
  };

  const getDefaultSeriousDefects = (): Defect[] => {
    return defects.filter(d => 
      d.severity === 'serious' || isDecayDefect(d)
    );
  };

  const getDefaultNonSeriousDefects = (): Defect[] => {
    return defects.filter(d => 
      d.severity !== 'serious' && !isDecayDefect(d)
    );
  };

  // Add defect to section
  const addDefectToSection = (defectId: string, section: 'serious' | 'nonSerious') => {
    const defect = defects.find(d => d.id === defectId);
    if (!defect) return;

    const currentOrg = getCurrentDefectOrg();
    // All defects can be moved to any section (they're all suggestions)
    const updatedOrg = {
      serious: [...currentOrg.serious.filter(id => id !== defectId)],
      nonSerious: [...currentOrg.nonSerious.filter(id => id !== defectId)],
    };

    if (section === 'serious') {
      if (!updatedOrg.serious.includes(defectId)) {
        updatedOrg.serious.push(defectId);
      }
    } else {
      if (!updatedOrg.nonSerious.includes(defectId)) {
        updatedOrg.nonSerious.push(defectId);
      }
    }

    updateCurrentDefectOrg(updatedOrg);
  };

  // Remove defect from section
  const removeDefectFromSection = (defectId: string, section: 'serious' | 'nonSerious') => {
    const currentOrg = getCurrentDefectOrg();
    // All defects can be removed (they're all suggestions)
    const updatedOrg = {
      serious: [...currentOrg.serious.filter(id => id !== defectId)],
      nonSerious: [...currentOrg.nonSerious.filter(id => id !== defectId)],
    };

    updateCurrentDefectOrg(updatedOrg);
  };

  // Toggle defect selection
  const toggleDefect = (defectId: string, section: 'serious' | 'nonSerious') => {
    const currentOrg = getCurrentDefectOrg();
    const isInSerious = currentOrg.serious.includes(defectId);
    const isInNonSerious = currentOrg.nonSerious.includes(defectId);

    if (section === 'serious') {
      if (isInSerious) {
        removeDefectFromSection(defectId, 'serious');
      } else {
        addDefectToSection(defectId, 'serious');
      }
    } else {
      if (isInNonSerious) {
        removeDefectFromSection(defectId, 'nonSerious');
      } else {
        addDefectToSection(defectId, 'nonSerious');
      }
    }
  };

  // Select/Deselect all for section
  const handleSelectAll = (section: 'serious' | 'nonSerious') => {
    const currentOrg = getCurrentDefectOrg();
    
    if (section === 'serious') {
      const defaultSerious = getDefaultSeriousDefects();
      const defaultSeriousIds = defaultSerious.map(d => d.id);
      
      // Check if all default serious defects are selected
      const allSelected = defaultSeriousIds.length === 0 || 
        defaultSeriousIds.every(id => currentOrg.serious.includes(id));
      
      if (allSelected) {
        // Deselect all serious defects
        const updatedOrg = {
          serious: [],
          nonSerious: [...currentOrg.nonSerious],
        };
        updateCurrentDefectOrg(updatedOrg);
      } else {
        // Select all default serious defects
        const updatedOrg = {
          serious: [...new Set([...currentOrg.serious, ...defaultSeriousIds])],
          nonSerious: currentOrg.nonSerious.filter(id => 
            !defaultSeriousIds.includes(id)
          ),
        };
        updateCurrentDefectOrg(updatedOrg);
      }
    } else {
      const defaultNonSerious = getDefaultNonSeriousDefects();
      const defaultNonSeriousIds = defaultNonSerious.map(d => d.id);
      
      // Check if all default non-serious defects are selected
      const allSelected = defaultNonSeriousIds.length > 0 && 
        defaultNonSeriousIds.every(id => currentOrg.nonSerious.includes(id));
      
      if (allSelected) {
        // Deselect all
        const updatedOrg = {
          serious: [...currentOrg.serious],
          nonSerious: [],
        };
        updateCurrentDefectOrg(updatedOrg);
      } else {
        // Select all default non-serious defects
        const updatedOrg = {
          serious: currentOrg.serious.filter(id => {
            const defect = defects.find(d => d.id === id);
            // Keep if it's decay or originally serious
            if (!defect) return true;
            if (isDecayDefect(defect) || defect.severity === 'serious') {
              return true;
            }
            // Remove if it's a non-serious defect that was moved to serious
            return !defaultNonSeriousIds.includes(id);
          }),
          nonSerious: [...defaultNonSeriousIds],
        };
        updateCurrentDefectOrg(updatedOrg);
      }
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    setOverId(event.over?.id as string | null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setOverId(null);
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Extract defect ID and section
    const getDefectId = (sortableId: string) => {
      return sortableId.replace('serious-defect-', '').replace('nonSerious-defect-', '');
    };

    const activeDefectId = getDefectId(activeId);
    const overDefectId = getDefectId(overId);

    const activeIsSerious = activeId.startsWith('serious-defect-');
    const overIsSerious = overId.startsWith('serious-defect-');

    const currentOrg = getCurrentDefectOrg();

    // All defects can be moved between sections (they're all suggestions)

    if (activeIsSerious !== overIsSerious) {
      // Moving between sections
      const updatedOrg = {
        serious: [...currentOrg.serious.filter(id => id !== activeDefectId)],
        nonSerious: [...currentOrg.nonSerious.filter(id => id !== activeDefectId)],
      };

      if (overIsSerious) {
        // Moving to serious
        const overIndex = updatedOrg.serious.indexOf(overDefectId);
        if (overIndex >= 0) {
          updatedOrg.serious.splice(overIndex, 0, activeDefectId);
        } else {
          updatedOrg.serious.push(activeDefectId);
        }
      } else {
        // Moving to non-serious
        const overIndex = updatedOrg.nonSerious.indexOf(overDefectId);
        if (overIndex >= 0) {
          updatedOrg.nonSerious.splice(overIndex, 0, activeDefectId);
        } else {
          updatedOrg.nonSerious.push(activeDefectId);
        }
      }

      updateCurrentDefectOrg(updatedOrg);
    } else {
      // Reordering within the same section
      const updatedOrg = { ...currentOrg };
      
      if (activeIsSerious) {
        const oldIndex = updatedOrg.serious.indexOf(activeDefectId);
        const newIndex = updatedOrg.serious.indexOf(overDefectId);
        updatedOrg.serious = arrayMove(updatedOrg.serious, oldIndex, newIndex);
      } else {
        const oldIndex = updatedOrg.nonSerious.indexOf(activeDefectId);
        const newIndex = updatedOrg.nonSerious.indexOf(overDefectId);
        updatedOrg.nonSerious = arrayMove(updatedOrg.nonSerious, oldIndex, newIndex);
      }
      
      updateCurrentDefectOrg(updatedOrg);
    }
  };

  // Get defects for each section
  const seriousDefects = useMemo(() => {
    const currentOrg = getCurrentDefectOrg();
    return currentOrg.serious
      .map(id => defects.find(d => d.id === id))
      .filter((d): d is Defect => d !== undefined);
  }, [defectOrganization, defects, useSingleGroup, activeGroupId, controlPointGroups]);
  
  const nonSeriousDefects = useMemo(() => {
    const currentOrg = getCurrentDefectOrg();
    return currentOrg.nonSerious
      .map(id => defects.find(d => d.id === id))
      .filter((d): d is Defect => d !== undefined);
  }, [defectOrganization, defects, useSingleGroup, activeGroupId, controlPointGroups]);

  const unselectedDefects = useMemo(() => {
    const currentOrg = getCurrentDefectOrg();
    return defects.filter(d => 
      !currentOrg.serious.includes(d.id) && 
      !currentOrg.nonSerious.includes(d.id)
    );
  }, [defects, defectOrganization, useSingleGroup, activeGroupId, controlPointGroups]);

  // Button text helpers
  const getSeriousButtonText = (): string => {
    const currentOrg = getCurrentDefectOrg();
    const defaultSerious = getDefaultSeriousDefects();
    const defaultSeriousIds = defaultSerious.map(d => d.id);
    // Check if all default serious defects are currently selected
    const allSelected = defaultSeriousIds.length === 0 || 
      defaultSeriousIds.every(id => currentOrg.serious.includes(id));
    return allSelected ? 'Deselect All' : 'Select All';
  };

  const getNonSeriousButtonText = (): string => {
    const currentOrg = getCurrentDefectOrg();
    const defaultNonSerious = getDefaultNonSeriousDefects();
    const defaultNonSeriousIds = defaultNonSerious.map(d => d.id);
    const allSelected = defaultNonSeriousIds.length > 0 && 
      defaultNonSeriousIds.every(id => currentOrg.nonSerious.includes(id));
    return allSelected ? 'Deselect All' : 'Select All';
  };

  if (loading) {
    return (
      <div style={{ padding: '1rem', textAlign: 'center', color: '#666' }}>
        <Trans>Loading defects...</Trans>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '1rem', color: '#d32f2f', backgroundColor: '#ffebee', borderRadius: '4px' }}>
        {error}
      </div>
    );
  }

  const addControlPointGroup = () => {
    if (controlPointGroups.length >= 5) {
      alert('Maximum of 5 control point groups allowed');
      return;
    }
    
    const newGroup: ControlPointGroup = {
      id: `group-${Date.now()}`,
      name: `Group ${controlPointGroups.length + 1}`,
      controlPoints: [],
      defectOrganization: {
        serious: [],
        nonSerious: [],
      },
    };
    
    const updatedGroups = [...controlPointGroups, newGroup];
    setControlPointGroups(updatedGroups);
    setActiveGroupId(newGroup.id);
    setUseSingleGroup(false);
    onOrganizationChange({
      ...defectOrganization,
      useSingleGroup: false,
      groups: updatedGroups,
    });
  };

  const removeControlPointGroup = (groupId: string) => {
    const updatedGroups = controlPointGroups.filter(g => g.id !== groupId);
    setControlPointGroups(updatedGroups);
    
    if (updatedGroups.length === 0) {
      setUseSingleGroup(true);
      setActiveGroupId(null);
      onOrganizationChange({
        ...defectOrganization,
        useSingleGroup: true,
        groups: [],
        singleGroupDefects: defectOrganization.singleGroupDefects || { serious: [], nonSerious: [] },
      });
    } else {
      setActiveGroupId(updatedGroups[0].id);
      onOrganizationChange({
        ...defectOrganization,
        useSingleGroup: false,
        groups: updatedGroups,
      });
    }
  };

  const updateGroupName = (groupId: string, name: string) => {
    const updatedGroups = controlPointGroups.map(g => 
      g.id === groupId ? { ...g, name } : g
    );
    setControlPointGroups(updatedGroups);
    onOrganizationChange({
      ...defectOrganization,
      groups: updatedGroups,
    });
  };

  const toggleControlPointInGroup = (groupId: string, controlPoint: string) => {
    const updatedGroups = controlPointGroups.map(g => {
      if (g.id === groupId) {
        const hasPoint = g.controlPoints.includes(controlPoint);
        return {
          ...g,
          controlPoints: hasPoint
            ? g.controlPoints.filter(cp => cp !== controlPoint)
            : [...g.controlPoints, controlPoint],
        };
      }
      return g;
    });
    setControlPointGroups(updatedGroups);
    onOrganizationChange({
      ...defectOrganization,
      groups: updatedGroups,
    });
  };

  const handleUseSingleGroupToggle = (useSingle: boolean) => {
    setUseSingleGroup(useSingle);
    if (useSingle) {
      // When switching to single group, preserve current defects if available
      const currentOrg = getCurrentDefectOrg();
      onOrganizationChange({
        ...defectOrganization,
        useSingleGroup: true,
        singleGroupDefects: currentOrg,
        groups: [],
      });
      setActiveGroupId(null);
    } else {
      // When switching to multiple groups, initialize with one group if none exist
      if (controlPointGroups.length === 0) {
        addControlPointGroup();
      } else {
        setActiveGroupId(controlPointGroups[0].id);
        onOrganizationChange({
          ...defectOrganization,
          useSingleGroup: false,
          groups: controlPointGroups,
        });
      }
    }
  };

  if (defects.length === 0) {
    return (
      <div style={{ padding: '1rem', textAlign: 'center', color: '#666' }}>
        <Trans>No defects found for this commodity. Defects will be populated automatically when you select a commodity.</Trans>
      </div>
    );
  }

  const currentDefectOrg = getCurrentDefectOrg();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Control Point Group Selection */}
      <div style={{
        padding: '1.5rem',
        backgroundColor: '#f9f9f9',
        borderRadius: '8px',
        border: '1px solid #e0e0e0',
      }}>
        <h3 style={{ 
          margin: 0, 
          marginBottom: '1rem',
          color: '#333', 
          fontWeight: '600',
          fontSize: '1.1rem'
        }}>
          <Trans>Organize Defects by Control Point Groups</Trans>
        </h3>
        
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.75rem',
            cursor: 'pointer',
            padding: '0.75rem',
            borderRadius: '4px',
            backgroundColor: useSingleGroup ? '#e8f5e9' : '#fff',
            border: `2px solid ${useSingleGroup ? '#228B22' : '#e0e0e0'}`,
            transition: 'all 0.2s ease',
          }}>
            <input
              type="radio"
              checked={useSingleGroup}
              onChange={() => handleUseSingleGroupToggle(true)}
              style={{ cursor: 'pointer' }}
            />
            <div>
              <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                <Trans>Same Defects for All Control Points</Trans>
              </div>
              <div style={{ fontSize: '0.875rem', color: '#666' }}>
                <Trans>Use the same defect list for all control points (Field, Receiving, PackLine, ColdStorage, Shipping)</Trans>
              </div>
            </div>
          </label>
        </div>

        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.75rem',
            cursor: 'pointer',
            padding: '0.75rem',
            borderRadius: '4px',
            backgroundColor: !useSingleGroup ? '#e8f5e9' : '#fff',
            border: `2px solid ${!useSingleGroup ? '#228B22' : '#e0e0e0'}`,
            transition: 'all 0.2s ease',
          }}>
            <input
              type="radio"
              checked={!useSingleGroup}
              onChange={() => handleUseSingleGroupToggle(false)}
              style={{ cursor: 'pointer' }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                <Trans>Different Defects by Control Point Groups</Trans>
              </div>
              <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.75rem' }}>
                <Trans>Define up to 5 groups of control points, each with its own defect list</Trans>
              </div>
              
              {!useSingleGroup && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {controlPointGroups.map((group, index) => (
                    <div
                      key={group.id}
                      style={{
                        padding: '1rem',
                        backgroundColor: activeGroupId === group.id ? '#e3f2fd' : '#fff',
                        border: `2px solid ${activeGroupId === group.id ? '#007AFF' : '#e0e0e0'}`,
                        borderRadius: '6px',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                        <div style={{ flex: 1 }}>
                          <input
                            type="text"
                            value={group.name}
                            onChange={(e) => updateGroupName(group.id, e.target.value)}
                            placeholder="Group name (e.g., Receiving & PackLine)"
                            style={{
                              width: '100%',
                              padding: '0.5rem 0.75rem',
                              fontSize: '0.875rem',
                              fontWeight: '600',
                              border: '1px solid #ddd',
                              borderRadius: '4px',
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', marginLeft: '1rem' }}>
                          <button
                            onClick={() => setActiveGroupId(group.id)}
                            style={{
                              padding: '0.375rem 0.875rem',
                              fontSize: '0.75rem',
                              fontWeight: '500',
                              backgroundColor: activeGroupId === group.id ? '#007AFF' : '#fff',
                              color: activeGroupId === group.id ? 'white' : '#007AFF',
                              border: '1px solid #007AFF',
                              borderRadius: '9999px',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease',
                            }}
                            onMouseEnter={(e) => {
                              if (activeGroupId !== group.id) {
                                e.currentTarget.style.backgroundColor = '#e3f2fd';
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (activeGroupId !== group.id) {
                                e.currentTarget.style.backgroundColor = '#fff';
                              }
                            }}
                          >
                            <Trans>Select</Trans>
                          </button>
                          {controlPointGroups.length > 1 && (
                            <button
                              onClick={() => removeControlPointGroup(group.id)}
                              style={{
                                padding: '0.375rem 0.875rem',
                                fontSize: '0.75rem',
                                fontWeight: '500',
                                backgroundColor: '#d32f2f',
                                color: 'white',
                                border: 'none',
                                borderRadius: '9999px',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = '#b71c1c';
                                e.currentTarget.style.transform = 'scale(1.05)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = '#d32f2f';
                                e.currentTarget.style.transform = 'scale(1)';
                              }}
                            >
                              <Trans>Remove</Trans>
                            </button>
                          )}
                        </div>
                      </div>
                      
                      <div style={{ marginTop: '0.75rem' }}>
                        <div style={{ fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem', color: '#666' }}>
                          <Trans>Select Control Points for this Group:</Trans>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                          {CONTROL_POINTS.map(cp => (
                            <label
                              key={cp}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.5rem 0.75rem',
                                backgroundColor: group.controlPoints.includes(cp) ? '#228B22' : '#fff',
                                color: group.controlPoints.includes(cp) ? 'white' : '#333',
                                border: `1px solid ${group.controlPoints.includes(cp) ? '#228B22' : '#ddd'}`,
                                borderRadius: '9999px',
                                cursor: 'pointer',
                                fontSize: '0.75rem',
                                fontWeight: '500',
                                transition: 'all 0.2s ease',
                              }}
                              onMouseEnter={(e) => {
                                if (!group.controlPoints.includes(cp)) {
                                  e.currentTarget.style.backgroundColor = '#f0f0f0';
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!group.controlPoints.includes(cp)) {
                                  e.currentTarget.style.backgroundColor = '#fff';
                                }
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={group.controlPoints.includes(cp)}
                                onChange={() => toggleControlPointInGroup(group.id, cp)}
                                style={{ cursor: 'pointer' }}
                              />
                              {cp}
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {controlPointGroups.length < 5 && (
                    <button
                      onClick={addControlPointGroup}
                      style={{
                        padding: '0.75rem 1.5rem',
                        fontSize: '0.875rem',
                        fontWeight: '500',
                        backgroundColor: '#fff',
                        color: '#228B22',
                        border: '2px dashed #228B22',
                        borderRadius: '9999px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#e8f5e9';
                        e.currentTarget.style.borderStyle = 'solid';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#fff';
                        e.currentTarget.style.borderStyle = 'dashed';
                      }}
                    >
                      + <Trans>Add Control Point Group</Trans> ({controlPointGroups.length}/5)
                    </button>
                  )}
                </div>
              )}
            </div>
          </label>
        </div>
      </div>

      {/* Active Group Indicator */}
      {!useSingleGroup && activeGroupId && (
        <div style={{
          padding: '1rem',
          backgroundColor: '#e3f2fd',
          borderRadius: '6px',
          border: '1px solid #90caf9',
        }}>
          <div style={{ fontSize: '0.875rem', fontWeight: '500', color: '#1976d2' }}>
            <Trans>Currently editing defects for:</Trans>{' '}
            <strong>{controlPointGroups.find(g => g.id === activeGroupId)?.name || 'Unknown Group'}</strong>
            {' '}({controlPointGroups.find(g => g.id === activeGroupId)?.controlPoints.join(', ') || 'No control points selected'})
          </div>
        </div>
      )}

      {/* Serious Defects Section */}
      <div>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: '1rem',
          paddingBottom: '0.75rem',
          borderBottom: '2px solid #d32f2f'
        }}>
          <h3 style={{ 
            margin: 0, 
            color: '#d32f2f', 
            fontWeight: '600',
            fontSize: '1.1rem'
          }}>
            <Trans>Serious Defects</Trans> ({seriousDefects.length})
          </h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => {
                setAddDefectSection('serious');
                setShowAddDefectModal(true);
                loadAvailableDefects();
              }}
              style={{
                padding: '0.375rem 0.875rem',
                fontSize: '0.75rem',
                fontWeight: '500',
                backgroundColor: '#d32f2f',
                color: 'white',
                border: 'none',
                borderRadius: '9999px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#b71c1c';
                e.currentTarget.style.transform = 'scale(1.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#d32f2f';
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <Trans>Add Defect</Trans>
            </button>
            <button
              onClick={() => handleSelectAll('serious')}
              style={{
                padding: '0.375rem 0.875rem',
                fontSize: '0.75rem',
                fontWeight: '500',
                backgroundColor: '#fff',
                border: '1px solid #d32f2f',
                color: '#d32f2f',
                borderRadius: '9999px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#d32f2f';
                e.currentTarget.style.color = '#fff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#fff';
                e.currentTarget.style.color = '#d32f2f';
              }}
            >
              <Trans>{getSeriousButtonText()}</Trans>
            </button>
          </div>
        </div>
        
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={seriousDefects.map(d => `serious-defect-${d.id}`)}
            strategy={verticalListSortingStrategy}
            id="serious-section"
          >
            {seriousDefects.length > 0 ? (
              seriousDefects.map(defect => {
                const itemId = `serious-defect-${defect.id}`;
                const isMovedToSerious = defect.severity !== 'serious' && !isDecayDefect(defect);
                return (
                  <SortableDefectItem
                    key={itemId}
                    id={itemId}
                    defect={defect}
                    isSelected={true}
                    onToggle={() => toggleDefect(defect.id, 'serious')}
                    isOver={overId === itemId && activeId !== itemId}
                    isMovedToSerious={isMovedToSerious}
                    section="serious"
                    onMoveToNonSerious={() => addDefectToSection(defect.id, 'nonSerious')}
                    onEdit={handleEditDefect}
                    onDelete={handleDeleteDefect}
                  />
                );
              })
            ) : (
              <div style={{ 
                padding: '2rem', 
                textAlign: 'center', 
                color: '#999',
                backgroundColor: '#fafafa',
                borderRadius: '4px',
                border: '1px dashed #e0e0e0'
              }}>
                <Trans>No serious defects selected. Use "Select All" or add defects from the list below.</Trans>
              </div>
            )}
          </SortableContext>
          <DragOverlay>
            {activeId ? (() => {
              const defectId = activeId.replace(/^(serious|nonSerious)-defect-/, '');
              const defect = defects.find(d => d.id === defectId);
              if (!defect) return null;
              return (
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  padding: '0.75rem',
                  backgroundColor: '#fff',
                  border: '2px solid #007AFF',
                  borderRadius: '4px',
                  boxShadow: '0 8px 16px rgba(0, 0, 0, 0.2)',
                  transform: 'rotate(2deg)',
                  opacity: 0.9,
                  width: '100%',
                  maxWidth: '400px',
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                      {defect.name}
                      <span style={{ 
                        marginLeft: '0.5rem', 
                        fontSize: '0.75rem', 
                        color: '#666',
                        fontWeight: 'normal'
                      }}>
                        ({defect.group})
                      </span>
                    </div>
                    <div style={{ fontSize: '0.875rem', color: '#666' }}>
                      {defect.description}
                    </div>
                  </div>
                </div>
              );
            })() : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Non-Serious Defects Section */}
      <div>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: '1rem',
          paddingBottom: '0.75rem',
          borderBottom: '2px solid #228B22'
        }}>
          <h3 style={{ 
            margin: 0, 
            color: '#228B22', 
            fontWeight: '600',
            fontSize: '1.1rem'
          }}>
            <Trans>Non-Serious Defects</Trans> ({nonSeriousDefects.length})
          </h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => {
                setAddDefectSection('nonSerious');
                setShowAddDefectModal(true);
                loadAvailableDefects();
              }}
              style={{
                padding: '0.375rem 0.875rem',
                fontSize: '0.75rem',
                fontWeight: '500',
                backgroundColor: '#228B22',
                color: 'white',
                border: 'none',
                borderRadius: '9999px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#1b6e1b';
                e.currentTarget.style.transform = 'scale(1.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#228B22';
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <Trans>Add Defect</Trans>
            </button>
            <button
              onClick={() => handleSelectAll('nonSerious')}
              style={{
                padding: '0.375rem 0.875rem',
                fontSize: '0.75rem',
                fontWeight: '500',
                backgroundColor: '#fff',
                border: '1px solid #228B22',
                color: '#228B22',
                borderRadius: '9999px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#228B22';
                e.currentTarget.style.color = '#fff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = '#fff';
                e.currentTarget.style.color = '#228B22';
              }}
            >
              <Trans>{getNonSeriousButtonText()}</Trans>
            </button>
          </div>
        </div>
        
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={nonSeriousDefects.map(d => `nonSerious-defect-${d.id}`)}
            strategy={verticalListSortingStrategy}
            id="nonSerious-section"
          >
            {nonSeriousDefects.length > 0 ? (
              nonSeriousDefects.map(defect => {
                const itemId = `nonSerious-defect-${defect.id}`;
                return (
                  <SortableDefectItem
                    key={itemId}
                    id={itemId}
                    defect={defect}
                    isSelected={true}
                    onToggle={() => toggleDefect(defect.id, 'nonSerious')}
                    isOver={overId === itemId && activeId !== itemId}
                    showMoveToSeriousToggle={true}
                    onMoveToSerious={() => addDefectToSection(defect.id, 'serious')}
                    section="nonSerious"
                    onEdit={handleEditDefect}
                    onDelete={handleDeleteDefect}
                  />
                );
              })
            ) : (
              <div style={{ 
                padding: '2rem', 
                textAlign: 'center', 
                color: '#999',
                backgroundColor: '#fafafa',
                borderRadius: '4px',
                border: '1px dashed #e0e0e0'
              }}>
                <Trans>No non-serious defects selected. Use "Select All" or add defects from the list below.</Trans>
              </div>
            )}
          </SortableContext>
          <DragOverlay>
            {activeId ? (() => {
              const defectId = activeId.replace(/^(serious|nonSerious)-defect-/, '');
              const defect = defects.find(d => d.id === defectId);
              if (!defect) return null;
              return (
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  padding: '0.75rem',
                  backgroundColor: '#fff',
                  border: '2px solid #007AFF',
                  borderRadius: '4px',
                  boxShadow: '0 8px 16px rgba(0, 0, 0, 0.2)',
                  transform: 'rotate(2deg)',
                  opacity: 0.9,
                  width: '100%',
                  maxWidth: '400px',
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                      {defect.name}
                      <span style={{ 
                        marginLeft: '0.5rem', 
                        fontSize: '0.75rem', 
                        color: '#666',
                        fontWeight: 'normal'
                      }}>
                        ({defect.group})
                      </span>
                    </div>
                    <div style={{ fontSize: '0.875rem', color: '#666' }}>
                      {defect.description}
                    </div>
                  </div>
                </div>
              );
            })() : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Available Defects - Easy Add Section */}
      {unselectedDefects.length > 0 && (
        <div>
          <h3 style={{ 
            margin: 0, 
            marginBottom: '1rem',
            color: '#666', 
            fontWeight: '600',
            fontSize: '1rem'
          }}>
            <Trans>Available Defects</Trans> ({unselectedDefects.length})
          </h3>
          <p style={{ 
            fontSize: '0.875rem', 
            color: '#666', 
            marginBottom: '1rem',
            fontStyle: 'italic'
          }}>
            <Trans>Click the buttons below to quickly add defects to the appropriate section.</Trans>
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {unselectedDefects.map(defect => {
              const isDecay = isDecayDefect(defect);
              const shouldBeSerious = defect.severity === 'serious' || isDecay;
              
              return (
                <div
                  key={defect.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.75rem',
                    backgroundColor: '#fafafa',
                    border: '1px solid #e0e0e0',
                    borderRadius: '4px',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '600', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {defect.name}
                      <span style={{ 
                        fontSize: '0.75rem', 
                        color: '#666',
                        fontWeight: 'normal'
                      }}>
                        ({defect.group})
                      </span>
                    </div>
                    <div style={{ fontSize: '0.875rem', color: '#666' }}>
                      {defect.description}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => addDefectToSection(defect.id, 'serious')}
                      disabled={!shouldBeSerious && isDecay}
                      style={{
                        padding: '0.375rem 0.875rem',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: shouldBeSerious ? '#d32f2f' : '#fff',
                        color: shouldBeSerious ? 'white' : '#d32f2f',
                        border: `1px solid #d32f2f`,
                        borderRadius: '9999px',
                        cursor: shouldBeSerious ? 'pointer' : 'not-allowed',
                        opacity: shouldBeSerious ? 1 : 0.5,
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (shouldBeSerious) {
                          e.currentTarget.style.backgroundColor = '#b71c1c';
                          e.currentTarget.style.transform = 'scale(1.05)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (shouldBeSerious) {
                          e.currentTarget.style.backgroundColor = '#d32f2f';
                          e.currentTarget.style.transform = 'scale(1)';
                        }
                      }}
                      title={shouldBeSerious ? 'Add to Serious Defects' : 'This defect should be in Serious section'}
                    >
                      <Trans>Add to Serious</Trans>
                    </button>
                    <button
                      onClick={() => addDefectToSection(defect.id, 'nonSerious')}
                      disabled={shouldBeSerious}
                      style={{
                        padding: '0.375rem 0.875rem',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: !shouldBeSerious ? '#228B22' : '#fff',
                        color: !shouldBeSerious ? 'white' : '#228B22',
                        border: `1px solid #228B22`,
                        borderRadius: '9999px',
                        cursor: !shouldBeSerious ? 'pointer' : 'not-allowed',
                        opacity: !shouldBeSerious ? 1 : 0.5,
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!shouldBeSerious) {
                          e.currentTarget.style.backgroundColor = '#1b6e1b';
                          e.currentTarget.style.transform = 'scale(1.05)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!shouldBeSerious) {
                          e.currentTarget.style.backgroundColor = '#228B22';
                          e.currentTarget.style.transform = 'scale(1)';
                        }
                      }}
                      title={!shouldBeSerious ? 'Add to Non-Serious Defects' : 'This defect should be in Serious section'}
                    >
                      <Trans>Add to Non-Serious</Trans>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditDefect(defect);
                      }}
                      style={{
                        padding: '0.375rem 0.875rem',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: '#007AFF',
                        color: 'white',
                        border: 'none',
                        borderRadius: '9999px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#0056b3';
                        e.currentTarget.style.transform = 'scale(1.05)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#007AFF';
                        e.currentTarget.style.transform = 'scale(1)';
                      }}
                      title="Edit Defect"
                    >
                      <Trans>Edit</Trans>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteDefect(defect.id);
                      }}
                      style={{
                        padding: '0.375rem 0.875rem',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: '#d32f2f',
                        color: 'white',
                        border: 'none',
                        borderRadius: '9999px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#b71c1c';
                        e.currentTarget.style.transform = 'scale(1.05)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#d32f2f';
                        e.currentTarget.style.transform = 'scale(1)';
                      }}
                      title="Delete Defect"
                    >
                      <Trans>Delete</Trans>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Defect Modal */}
      {showAddDefectModal && (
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
            maxHeight: '80vh',
            overflow: 'auto',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0 }}>
                {editingDefect ? (
                  <Trans>Edit Defect</Trans>
                ) : addDefectSection === 'serious' ? (
                  <Trans>Add Defect to Serious Defects</Trans>
                ) : (
                  <Trans>Add Defect to Non-Serious Defects</Trans>
                )}
              </h2>
              <button
                onClick={() => {
                  setShowAddDefectModal(false);
                  setAddDefectSection(null);
                  setSearchTerm('');
                  setShowCustomDefectForm(false);
                  setEditingDefect(null);
                  setCustomDefect({ name: '', description: '', group: '', code: '', inspection_notes: '', severity: 'serious' });
                }}
                style={{
                  padding: '0.375rem 0.75rem',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  backgroundColor: '#f5f5f5',
                  border: '1px solid #ddd',
                  borderRadius: '9999px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#e0e0e0';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#f5f5f5';
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="Search defects..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '1rem',
                }}
              />
              <button
                onClick={() => {
                  setShowCustomDefectForm(true);
                  setSearchTerm('');
                  // Initialize severity based on which section we're adding to
                  setCustomDefect({ 
                    name: '', 
                    description: '', 
                    group: '', 
                    code: '', 
                    inspection_notes: '', 
                    severity: addDefectSection === 'serious' ? 'serious' : 'non-serious' 
                  });
                }}
                style={{
                  padding: '0.5rem 1rem',
                  fontSize: '0.75rem',
                  fontWeight: '500',
                  backgroundColor: '#007AFF',
                  color: 'white',
                  border: 'none',
                  borderRadius: '9999px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#0056b3';
                  e.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#007AFF';
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <Trans>Create Custom Defect</Trans>
              </button>
            </div>

            {showCustomDefectForm ? (
              <div>
                <div style={{ marginBottom: '1rem' }}>
                  <button
                    onClick={() => {
                      setShowCustomDefectForm(false);
                      setEditingDefect(null);
                      setCustomDefect({ name: '', description: '', group: '', code: '', inspection_notes: '', severity: addDefectSection === 'serious' ? 'serious' : 'non-serious' });
                    }}
                    style={{
                      padding: '0.375rem 0.875rem',
                      fontSize: '0.75rem',
                      fontWeight: '500',
                      backgroundColor: '#f5f5f5',
                      border: '1px solid #ddd',
                      borderRadius: '9999px',
                      cursor: 'pointer',
                      marginBottom: '1rem',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#e0e0e0';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#f5f5f5';
                    }}
                  >
                    ← <Trans>Back to Defect List</Trans>
                  </button>
                  {editingDefect && (
                    <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#e3f2fd', borderRadius: '4px', border: '1px solid #90caf9' }}>
                      <strong><Trans>Editing:</Trans></strong> {editingDefect.name}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                      <Trans>Defect Name</Trans> *
                    </label>
                    <input
                      type="text"
                      value={customDefect.name}
                      onChange={(e) => setCustomDefect({ ...customDefect, name: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '1rem',
                      }}
                      placeholder="e.g., Custom Defect Name"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                      <Trans>Description</Trans> *
                    </label>
                    <textarea
                      value={customDefect.description}
                      onChange={(e) => setCustomDefect({ ...customDefect, description: e.target.value })}
                      rows={3}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '1rem',
                        fontFamily: 'inherit',
                      }}
                      placeholder="Describe the defect..."
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                      <Trans>Defect Group</Trans> *
                    </label>
                    <select
                      value={customDefect.group}
                      onChange={(e) => setCustomDefect({ ...customDefect, group: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '1rem',
                      }}
                    >
                      <option value=""><Trans>Select Group</Trans></option>
                      <option value="Decay"><Trans>Decay</Trans></option>
                      <option value="Physical Damage"><Trans>Physical Damage</Trans></option>
                      <option value="Discoloration"><Trans>Discoloration</Trans></option>
                      <option value="Quality Defects"><Trans>Quality Defects</Trans></option>
                      <option value="Temperature Injury"><Trans>Temperature Injury</Trans></option>
                      <option value="Internal Defects"><Trans>Internal Defects</Trans></option>
                      <option value="Oxidation"><Trans>Oxidation</Trans></option>
                      <option value="Disease"><Trans>Disease</Trans></option>
                      <option value="Pest Damage"><Trans>Pest Damage</Trans></option>
                      <option value="Serious Defects"><Trans>Serious Defects</Trans></option>
                      <option value="Minor Defects"><Trans>Minor Defects</Trans></option>
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                        <Trans>Defect Code</Trans> (optional)
                      </label>
                      <input
                        type="text"
                        value={customDefect.code}
                        onChange={(e) => setCustomDefect({ ...customDefect, code: e.target.value })}
                        style={{
                          width: '100%',
                          padding: '0.75rem',
                          border: '1px solid #ddd',
                          borderRadius: '4px',
                          fontSize: '1rem',
                        }}
                        placeholder="e.g., custom_defect_code"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                        <Trans>Severity</Trans> *
                      </label>
                      <select
                        value={customDefect.severity}
                        onChange={(e) => setCustomDefect({ ...customDefect, severity: e.target.value as 'serious' | 'non-serious' | 'minor' })}
                        style={{
                          width: '100%',
                          padding: '0.75rem',
                          border: '1px solid #ddd',
                          borderRadius: '4px',
                          fontSize: '1rem',
                        }}
                      >
                        <option value="serious"><Trans>Serious</Trans></option>
                        <option value="non-serious"><Trans>Non-Serious</Trans></option>
                        <option value="minor"><Trans>Minor</Trans></option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                      <Trans>Inspection Notes</Trans> (optional)
                    </label>
                    <textarea
                      value={customDefect.inspection_notes}
                      onChange={(e) => setCustomDefect({ ...customDefect, inspection_notes: e.target.value })}
                      rows={2}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '1rem',
                        fontFamily: 'inherit',
                      }}
                      placeholder="Specific inspection procedures or notes..."
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                    <button
                      onClick={() => {
                        setShowCustomDefectForm(false);
                        setEditingDefect(null);
                        setCustomDefect({ name: '', description: '', group: '', code: '', inspection_notes: '', severity: addDefectSection === 'serious' ? 'serious' : 'non-serious' });
                      }}
                      style={{
                        padding: '0.5rem 1rem',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: '#f5f5f5',
                        border: '1px solid #ddd',
                        borderRadius: '9999px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#e0e0e0';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#f5f5f5';
                      }}
                    >
                      <Trans>Cancel</Trans>
                    </button>
                    <button
                      onClick={async () => {
                        if (!customDefect.name.trim() || !customDefect.description.trim() || !customDefect.group) {
                          alert('Please fill in all required fields (Name, Description, Group)');
                          return;
                        }

                        try {
                          if (editingDefect) {
                            // Update existing defect
                            const updated = await updateDefect(editingDefect.id, {
                              name: customDefect.name.trim(),
                              group: customDefect.group,
                              description: customDefect.description.trim(),
                              severity: customDefect.severity,
                              code: customDefect.code.trim() || undefined,
                              inspection_notes: customDefect.inspection_notes.trim() || undefined,
                            });

                            // Reload defects
                            await loadDefects();

                            // Update organization if severity changed
                            const oldSeverity = (editingDefect.metadata as any)?.severity || editingDefect.severity || 'non-serious';
                            const newSeverity = customDefect.severity;
                            
                            if (oldSeverity !== newSeverity) {
                              // Remove from old section
                              const currentOrg = getCurrentDefectOrg();
                              const updatedOrg = {
                                serious: currentOrg.serious.filter((id: string) => id !== editingDefect.id),
                                nonSerious: currentOrg.nonSerious.filter((id: string) => id !== editingDefect.id),
                              };
                              
                              // Add to new section
                              const targetSection = newSeverity === 'serious' ? 'serious' : 'nonSerious';
                              if (targetSection === 'serious') {
                                updatedOrg.serious.push(editingDefect.id);
                              } else {
                                updatedOrg.nonSerious.push(editingDefect.id);
                              }
                              
                              updateCurrentDefectOrg(updatedOrg);
                            }
                          } else {
                            // Create new defect
                            const created = await createDefect({
                              name: customDefect.name.trim(),
                              group: customDefect.group,
                              description: customDefect.description.trim(),
                              severity: customDefect.severity,
                              commodity: commodity,
                              unitId: unitId,
                              code: customDefect.code.trim() || undefined,
                              inspection_notes: customDefect.inspection_notes.trim() || undefined,
                            });

                            // Reload defects to get the new one
                            await loadDefects();

                            // Add to the appropriate section based on severity
                            const targetSection = customDefect.severity === 'serious' ? 'serious' : 'nonSerious';
                            addDefectToSection(created.id, targetSection);
                          }

                          // Close modal and reset form
                          setShowAddDefectModal(false);
                          setAddDefectSection(null);
                          setSearchTerm('');
                          setShowCustomDefectForm(false);
                          setEditingDefect(null);
                          setCustomDefect({ name: '', description: '', group: '', code: '', inspection_notes: '', severity: 'serious' });
                        } catch (err: any) {
                          console.error('Error saving defect:', err);
                          alert(err.response?.data?.error || 'Failed to save defect');
                        }
                      }}
                      style={{
                        padding: '0.5rem 1rem',
                        fontSize: '0.75rem',
                        fontWeight: '500',
                        backgroundColor: customDefect.severity === 'serious' ? '#d32f2f' : '#228B22',
                        color: 'white',
                        border: 'none',
                        borderRadius: '9999px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = customDefect.severity === 'serious' ? '#b71c1c' : '#1b6e1b';
                        e.currentTarget.style.transform = 'scale(1.05)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = customDefect.severity === 'serious' ? '#d32f2f' : '#228B22';
                        e.currentTarget.style.transform = 'scale(1)';
                      }}
                    >
                      {editingDefect ? <Trans>Save Changes</Trans> : <Trans>Create & Add</Trans>}
                    </button>
                  </div>
                </div>
              </div>
            ) : loadingAvailableDefects ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>
                <Trans>Loading available defects...</Trans>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '50vh', overflow: 'auto' }}>
                {availableDefects
                  .filter(defect => {
                    if (!searchTerm) return true;
                    const search = searchTerm.toLowerCase();
                    return defect.name.toLowerCase().includes(search) ||
                           defect.description.toLowerCase().includes(search) ||
                           defect.group.toLowerCase().includes(search);
                  })
                  .filter(defect => {
                    // Filter out defects that are already in the current defects list
                    return !defects.some(d => d.name.toLowerCase() === defect.name.toLowerCase());
                  })
                  .map(defect => (
                    <div
                      key={defect.code}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.75rem',
                        backgroundColor: '#fafafa',
                        border: '1px solid #e0e0e0',
                        borderRadius: '4px',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: '600', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {defect.name}
                          <span style={{ 
                            fontSize: '0.75rem', 
                            color: '#666',
                            fontWeight: 'normal'
                          }}>
                            ({defect.group})
                          </span>
                          <span style={{
                            fontSize: '0.75rem',
                            backgroundColor: defect.severity === 'serious' ? '#d32f2f' : '#228B22',
                            color: 'white',
                            padding: '0.125rem 0.375rem',
                            borderRadius: '3px',
                            fontWeight: '600',
                          }}>
                            {defect.severity}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.875rem', color: '#666' }}>
                          {defect.description}
                        </div>
                        {defect.inspection_notes && (
                          <div style={{ fontSize: '0.75rem', color: '#888', marginTop: '0.25rem', fontStyle: 'italic' }}>
                            {defect.inspection_notes}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            // Create the defect in the database
                            const created = await createDefect({
                              name: defect.name,
                              group: defect.group,
                              description: defect.description,
                              severity: defect.severity,
                              commodity: commodity,
                              unitId: unitId,
                              code: defect.code,
                              inspection_notes: defect.inspection_notes,
                            });

                            // Reload defects to get the new one
                            const updatedDefects = await getUSDADefectsForCommodity(commodity, unitId);
                            setDefects(updatedDefects);

                            // Add to the selected section
                            addDefectToSection(created.id, addDefectSection!);

                            // Close modal
                            setShowAddDefectModal(false);
                            setAddDefectSection(null);
                            setSearchTerm('');
                          } catch (err: any) {
                            console.error('Error creating defect:', err);
                            alert(err.response?.data?.error || 'Failed to create defect');
                          }
                        }}
                        style={{
                          padding: '0.375rem 0.875rem',
                          fontSize: '0.75rem',
                          fontWeight: '500',
                          backgroundColor: addDefectSection === 'serious' ? '#d32f2f' : '#228B22',
                          color: 'white',
                          border: 'none',
                          borderRadius: '9999px',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          transition: 'all 0.2s ease',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = addDefectSection === 'serious' ? '#b71c1c' : '#1b6e1b';
                          e.currentTarget.style.transform = 'scale(1.05)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = addDefectSection === 'serious' ? '#d32f2f' : '#228B22';
                          e.currentTarget.style.transform = 'scale(1)';
                        }}
                      >
                        <Trans>Add</Trans>
                      </button>
                    </div>
                  ))}
                {availableDefects.filter(defect => {
                  if (!searchTerm) return true;
                  const search = searchTerm.toLowerCase();
                  return defect.name.toLowerCase().includes(search) ||
                         defect.description.toLowerCase().includes(search) ||
                         defect.group.toLowerCase().includes(search);
                }).filter(defect => {
                  return !defects.some(d => d.name.toLowerCase() === defect.name.toLowerCase());
                }).length === 0 && (
                  <div style={{ padding: '2rem', textAlign: 'center', color: '#999' }}>
                    <Trans>No defects available to add. All defects are already in the list.</Trans>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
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
          zIndex: 1001,
        }}>
          <div style={{
            backgroundColor: '#fff',
            borderRadius: '8px',
            padding: '2rem',
            maxWidth: '500px',
            width: '90%',
          }}>
            <h2 style={{ margin: 0, marginBottom: '1rem' }}>
              <Trans>Confirm Delete</Trans>
            </h2>
            <p style={{ marginBottom: '1.5rem', color: '#666' }}>
              <Trans>Are you sure you want to delete this defect? This action cannot be undone.</Trans>
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                style={{
                  padding: '0.5rem 1rem',
                  fontSize: '0.75rem',
                  fontWeight: '500',
                  backgroundColor: '#f5f5f5',
                  border: '1px solid #ddd',
                  borderRadius: '9999px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#e0e0e0';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#f5f5f5';
                }}
              >
                <Trans>Cancel</Trans>
              </button>
              <button
                onClick={() => confirmDeleteDefect(showDeleteConfirm!)}
                style={{
                  padding: '0.5rem 1rem',
                  fontSize: '0.75rem',
                  fontWeight: '500',
                  backgroundColor: '#d32f2f',
                  color: 'white',
                  border: 'none',
                  borderRadius: '9999px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#b71c1c';
                  e.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#d32f2f';
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <Trans>Delete</Trans>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
