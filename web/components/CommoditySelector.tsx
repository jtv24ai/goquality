'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { getCommodities } from '@/lib/paca';
import Trans from './Trans';

interface Lookup {
  id: string;
  type: string;
  name: string;
  code?: string;
}

interface CommoditySelectorProps {
  value: string;
  onChange: (value: string) => void;
  unitId?: string;
  className?: string;
}

export default function CommoditySelector({
  value,
  onChange,
  unitId,
  className = '',
}: CommoditySelectorProps) {
  const [lookupCommodities, setLookupCommodities] = useState<Lookup[]>([]);
  const [pacaCommodities, setPacaCommodities] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customValue, setCustomValue] = useState('');

  useEffect(() => {
    loadCommodities();
  }, [unitId]);

  const loadCommodities = async () => {
    setLoading(true);
    try {
      // Load commodities from lookups
      const lookupsResponse = await api.get('/lookups', {
        params: { type: 'Commodity', ...(unitId && { unitId }) },
      });
      setLookupCommodities(lookupsResponse.data.data || []);

      // Load commodities from PACA guidelines
      const pacaCommoditiesList = await getCommodities();
      setPacaCommodities(pacaCommoditiesList);
    } catch (error) {
      console.error('Error loading commodities:', error);
    } finally {
      setLoading(false);
    }
  };

  // Common commodity names that should appear first (always show these)
  const commonCommodities = [
    'Broccoli',
    'Beets',
    'Carrots',
    'Celery',
    'Cabbage',
    'Cauliflower',
    'Lettuce',
  ];

  // Combine lookup commodities and PACA commodities
  // Always include common commodities first, then others
  const allCommodities = [
    // Always show common commodities first (these will work with alias matching)
    ...commonCommodities,
    // Then add lookup commodities not in common list
    ...lookupCommodities
      .map(l => l.name)
      .filter(name => !commonCommodities.some(c => c.toLowerCase() === name.toLowerCase())),
    // Finally add PACA commodities not already included
    ...pacaCommodities.filter(c => {
      const cLower = c.toLowerCase();
      return !lookupCommodities.some(l => l.name.toLowerCase() === cLower) &&
             !commonCommodities.some(cc => {
               const ccLower = cc.toLowerCase();
               return cLower === ccLower || cLower.startsWith(ccLower + ',') || cLower.startsWith(ccLower + ' ');
             });
    }),
  ];

  // Remove duplicates while preserving order
  const uniqueCommodities = Array.from(new Set(allCommodities));

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedValue = e.target.value;
    if (selectedValue === '__custom__') {
      setShowCustomInput(true);
      setCustomValue(value);
    } else {
      setShowCustomInput(false);
      onChange(selectedValue);
    }
  };

  const handleCustomInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomValue(e.target.value);
    onChange(e.target.value);
  };

  const handleCustomInputBlur = () => {
    if (customValue.trim() === '') {
      setShowCustomInput(false);
    }
  };

  if (loading) {
    return (
      <select
        className={className}
        disabled
        style={{
          width: '100%',
          padding: '0.75rem',
          border: '1px solid #ddd',
          borderRadius: '4px',
          fontSize: '1rem',
        }}
      >
        <option><Trans>Loading commodities...</Trans></option>
      </select>
    );
  }

  if (showCustomInput) {
    return (
      <div>
        <input
          type="text"
          value={customValue}
          onChange={handleCustomInputChange}
          onBlur={handleCustomInputBlur}
          placeholder="Enter commodity name"
          className={className}
          style={{
            width: '100%',
            padding: '0.75rem',
            border: '1px solid #ddd',
            borderRadius: '4px',
            fontSize: '1rem',
          }}
          autoFocus
        />
        <button
          type="button"
          onClick={() => {
            setShowCustomInput(false);
            if (customValue.trim() === '') {
              onChange('');
            }
          }}
          style={{
            marginTop: '0.5rem',
            padding: '0.25rem 0.75rem',
            fontSize: '0.875rem',
            color: '#666',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <Trans>Cancel</Trans>
        </button>
      </div>
    );
  }

  return (
    <select
      value={value}
      onChange={handleSelectChange}
      className={className}
      style={{
        width: '100%',
        padding: '0.75rem',
        border: '1px solid #ddd',
        borderRadius: '4px',
        fontSize: '1rem',
      }}
    >
      <option value=""><Trans>Select Commodity</Trans></option>
      {/* Always show common commodities first */}
      <optgroup label={<Trans>Common Commodities</Trans>}>
        {commonCommodities.map((commodity) => (
          <option key={commodity} value={commodity}>
            {commodity}
          </option>
        ))}
      </optgroup>
      {/* Show other commodities if any */}
      {uniqueCommodities.filter(c => !commonCommodities.includes(c)).length > 0 && (
        <optgroup label={<Trans>Other Commodities</Trans>}>
          {uniqueCommodities
            .filter(c => !commonCommodities.includes(c))
            .map((commodity) => (
              <option key={commodity} value={commodity}>
                {commodity}
              </option>
            ))}
        </optgroup>
      )}
      <option value="__custom__">
        + <Trans>Add Custom Commodity</Trans>
      </option>
    </select>
  );
}

