'use client';

import React, { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getUSDADefectsForCommodity } from '@/lib/usdaDefects';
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
  };
}

interface DefectSelectorProps {
  commodity: string;
  unitId: string;
  selectedDefectIds: string[];
  onSelectionChange: (defectIds: string[]) => void;
}

export default function DefectSelector({
  commodity,
  unitId,
  selectedDefectIds,
  onSelectionChange,
}: DefectSelectorProps) {
  const [defects, setDefects] = useState<Defect[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (commodity && unitId) {
      loadDefects();
    }
  }, [commodity, unitId]);

  const loadDefects = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getUSDADefectsForCommodity(commodity, unitId);
      setDefects(data);
    } catch (err: any) {
      console.error('Error loading defects:', err);
      setError(err.message || 'Failed to load defects');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDefect = (defectId: string) => {
    if (selectedDefectIds.includes(defectId)) {
      onSelectionChange(selectedDefectIds.filter(id => id !== defectId));
    } else {
      onSelectionChange([...selectedDefectIds, defectId]);
    }
  };

  const handleSelectAll = (severity: 'serious' | 'non-serious' | 'minor') => {
    const defectsOfSeverity = defects.filter(d => d.severity === severity).map(d => d.id);
    const allSelected = defectsOfSeverity.every(id => selectedDefectIds.includes(id));
    
    if (allSelected) {
      // Deselect all of this severity
      onSelectionChange(selectedDefectIds.filter(id => !defectsOfSeverity.includes(id)));
    } else {
      // Select all of this severity
      const newSelection = [...selectedDefectIds];
      defectsOfSeverity.forEach(id => {
        if (!newSelection.includes(id)) {
          newSelection.push(id);
        }
      });
      onSelectionChange(newSelection);
    }
  };

  // Group defects by severity
  const seriousDefects = defects.filter(d => d.severity === 'serious');
  const nonSeriousDefects = defects.filter(d => d.severity === 'non-serious' || d.severity === 'minor');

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

  if (defects.length === 0) {
    return (
      <div style={{ padding: '1rem', textAlign: 'center', color: '#666' }}>
        <Trans>No defects found for this commodity. Defects will be populated automatically when you select a commodity.</Trans>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Serious Defects */}
      {seriousDefects.length > 0 && (
        <div>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: '0.75rem',
            paddingBottom: '0.5rem',
            borderBottom: '2px solid #d32f2f'
          }}>
            <h3 style={{ 
              margin: 0, 
              color: '#d32f2f', 
              fontWeight: '600',
              fontSize: '1rem'
            }}>
              <Trans>Serious Defects</Trans> ({seriousDefects.length})
            </h3>
            <button
              onClick={() => handleSelectAll('serious')}
              style={{
                padding: '0.25rem 0.75rem',
                fontSize: '0.875rem',
                backgroundColor: '#fff',
                border: '1px solid #d32f2f',
                color: '#d32f2f',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              {seriousDefects.every(d => selectedDefectIds.includes(d.id)) ? (
                <Trans>Deselect All</Trans>
              ) : (
                <Trans>Select All</Trans>
              )}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {seriousDefects.map(defect => (
              <label
                key={defect.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  padding: '0.75rem',
                  backgroundColor: selectedDefectIds.includes(defect.id) ? '#ffebee' : '#fafafa',
                  border: `1px solid ${selectedDefectIds.includes(defect.id) ? '#d32f2f' : '#e0e0e0'}`,
                  borderRadius: '4px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedDefectIds.includes(defect.id)}
                  onChange={() => handleToggleDefect(defect.id)}
                  style={{ marginTop: '0.25rem' }}
                />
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
                  <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.25rem' }}>
                    {defect.description}
                  </div>
                  {defect.metadata?.usdaLimits && (
                    <div style={{ fontSize: '0.75rem', color: '#888', fontStyle: 'italic' }}>
                      {defect.metadata.usdaLimits.tolerance && (
                        <span>Limit: {defect.metadata.usdaLimits.tolerance}</span>
                      )}
                      {defect.metadata.usdaLimits.maxPercent !== undefined && (
                        <span>Max: {defect.metadata.usdaLimits.maxPercent}%</span>
                      )}
                    </div>
                  )}
                </div>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Non-Serious Defects */}
      {nonSeriousDefects.length > 0 && (
        <div>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: '0.75rem',
            paddingBottom: '0.5rem',
            borderBottom: '2px solid #228B22'
          }}>
            <h3 style={{ 
              margin: 0, 
              color: '#228B22', 
              fontWeight: '600',
              fontSize: '1rem'
            }}>
              <Trans>Non-Serious Defects</Trans> ({nonSeriousDefects.length})
            </h3>
            <button
              onClick={() => handleSelectAll('non-serious')}
              style={{
                padding: '0.25rem 0.75rem',
                fontSize: '0.875rem',
                backgroundColor: '#fff',
                border: '1px solid #228B22',
                color: '#228B22',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              {nonSeriousDefects.every(d => selectedDefectIds.includes(d.id)) ? (
                <Trans>Deselect All</Trans>
              ) : (
                <Trans>Select All</Trans>
              )}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {nonSeriousDefects.map(defect => (
              <label
                key={defect.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  padding: '0.75rem',
                  backgroundColor: selectedDefectIds.includes(defect.id) ? '#e8f5e9' : '#fafafa',
                  border: `1px solid ${selectedDefectIds.includes(defect.id) ? '#228B22' : '#e0e0e0'}`,
                  borderRadius: '4px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedDefectIds.includes(defect.id)}
                  onChange={() => handleToggleDefect(defect.id)}
                  style={{ marginTop: '0.25rem' }}
                />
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
                  <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.25rem' }}>
                    {defect.description}
                  </div>
                  {defect.metadata?.usdaLimits && (
                    <div style={{ fontSize: '0.75rem', color: '#888', fontStyle: 'italic' }}>
                      {defect.metadata.usdaLimits.tolerance && (
                        <span>Limit: {defect.metadata.usdaLimits.tolerance}</span>
                      )}
                      {defect.metadata.usdaLimits.maxPercent !== undefined && (
                        <span>Max: {defect.metadata.usdaLimits.maxPercent}%</span>
                      )}
                    </div>
                  )}
                </div>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}



