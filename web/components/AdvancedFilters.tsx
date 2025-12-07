'use client';

import { useState } from 'react';
import Trans from './Trans';

interface FilterOptions {
  from?: string;
  to?: string;
  unitId?: string;
  commodity?: string;
  controlPoint?: string;
  inspectorId?: string;
  search?: string;
}

interface AdvancedFiltersProps {
  filters: FilterOptions;
  onFiltersChange: (filters: FilterOptions) => void;
  units?: Array<{ id: string; name: string }>;
  inspectors?: Array<{ id: string; name: string }>;
  showUnitFilter?: boolean;
}

export default function AdvancedFilters({
  filters,
  onFiltersChange,
  units = [],
  inspectors = [],
  showUnitFilter = false,
}: AdvancedFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);

  const updateFilter = (key: keyof FilterOptions, value: string | undefined) => {
    onFiltersChange({
      ...filters,
      [key]: value || undefined,
    });
  };

  const clearFilters = () => {
    onFiltersChange({});
  };

  const hasActiveFilters = Object.keys(filters).length > 0;

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: hasActiveFilters ? '#007AFF' : '#f5f5f5',
            color: hasActiveFilters ? 'white' : '#333',
            border: '1px solid #ddd',
            borderRadius: '4px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <span>🔍</span>
          <Trans>Filters</Trans>
          {hasActiveFilters && (
            <span style={{
              backgroundColor: 'rgba(255,255,255,0.3)',
              padding: '0.125rem 0.5rem',
              borderRadius: '12px',
              fontSize: '0.75rem',
            }}>
              {Object.keys(filters).length}
            </span>
          )}
        </button>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#fff',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.875rem',
            }}
          >
            <Trans>Clear All</Trans>
          </button>
        )}
      </div>

      {isOpen && (
        <div style={{
          padding: '1.5rem',
          backgroundColor: '#fff',
          borderRadius: '8px',
          border: '1px solid #e0e0e0',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
        }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500' }}>
              <Trans>Search</Trans>
            </label>
            <input
              type="text"
              placeholder="Search by ID or plan name..."
              value={filters.search || ''}
              onChange={(e) => updateFilter('search', e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '0.875rem',
              }}
            />
          </div>

          {showUnitFilter && units.length > 0 && (
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500' }}>
                <Trans>Unit</Trans>
              </label>
              <select
                value={filters.unitId || ''}
                onChange={(e) => updateFilter('unitId', e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '0.875rem',
                }}
              >
                <option value=""><Trans>All Units</Trans></option>
                {units.map(unit => (
                  <option key={unit.id} value={unit.id}>{unit.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500' }}>
              <Trans>Commodity</Trans>
            </label>
            <input
              type="text"
              placeholder="Filter by commodity..."
              value={filters.commodity || ''}
              onChange={(e) => updateFilter('commodity', e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '0.875rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500' }}>
              <Trans>Control Point</Trans>
            </label>
            <select
              value={filters.controlPoint || ''}
              onChange={(e) => updateFilter('controlPoint', e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '0.875rem',
              }}
            >
              <option value=""><Trans>All Control Points</Trans></option>
              <option value="Field"><Trans>Field</Trans></option>
              <option value="Receiving"><Trans>Receiving</Trans></option>
              <option value="PackLine"><Trans>PackLine</Trans></option>
              <option value="ColdStorage"><Trans>ColdStorage</Trans></option>
              <option value="Shipping"><Trans>Shipping</Trans></option>
            </select>
          </div>

          {inspectors.length > 0 && (
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500' }}>
                <Trans>Inspector</Trans>
              </label>
              <select
                value={filters.inspectorId || ''}
                onChange={(e) => updateFilter('inspectorId', e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '0.875rem',
                }}
              >
                <option value=""><Trans>All Inspectors</Trans></option>
                {inspectors.map(inspector => (
                  <option key={inspector.id} value={inspector.id}>{inspector.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500' }}>
              <Trans>From Date</Trans>
            </label>
            <input
              type="date"
              value={filters.from || ''}
              onChange={(e) => updateFilter('from', e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '0.875rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: '500' }}>
              <Trans>To Date</Trans>
            </label>
            <input
              type="date"
              value={filters.to || ''}
              onChange={(e) => updateFilter('to', e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '0.875rem',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

