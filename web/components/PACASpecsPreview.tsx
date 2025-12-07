'use client';

import { useEffect, useState } from 'react';
import { getCommodityGuidelines, type PACAGuidelines } from '@/lib/paca';
import Trans from './Trans';
import Card from './ui/Card';

interface PACASpecsPreviewProps {
  commodity: string;
  onApply?: (guidelines: PACAGuidelines) => void;
}

export default function PACASpecsPreview({ commodity, onApply }: PACASpecsPreviewProps) {
  const [guidelines, setGuidelines] = useState<PACAGuidelines | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!commodity || commodity.trim() === '') {
      setGuidelines(null);
      setError('');
      return;
    }

    const loadGuidelines = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await getCommodityGuidelines(commodity);
        if (data) {
          setGuidelines(data);
          setError('');
        } else {
          // Commodity not found - but don't show error for common commodities
          // as they might work with fuzzy matching on the backend
          setGuidelines(null);
          setError('');
        }
      } catch (err: any) {
        // Only show error for actual API errors, not 404s
        if (err.response?.status !== 404) {
          setError(err.message || 'Failed to load PACA guidelines');
        } else {
          setError('');
        }
        setGuidelines(null);
      } finally {
        setLoading(false);
      }
    };

    loadGuidelines();
  }, [commodity]);

  if (!commodity || commodity.trim() === '') {
    return null;
  }

  if (loading) {
    return (
      <Card className="p-4 border-primary-200 bg-primary-50">
        <div className="text-sm text-gray-600">
          <Trans>Loading USDA specs...</Trans>
        </div>
      </Card>
    );
  }

  // Only show error if there's a real error message (not just "not found")
  if (error && error.trim() !== '') {
    return (
      <Card className="p-4 border-amber-200 bg-amber-50">
        <div className="text-sm text-amber-700">
          {error}
        </div>
      </Card>
    );
  }

  // If no guidelines found, don't show anything (commodity might still work)
  if (!guidelines) {
    return null;
  }

  return (
    <Card className="p-6 border-primary-200 bg-primary-50/50">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
            <Trans>USDA PACA Guidelines</Trans>
          </h3>
          <p className="text-sm text-gray-600">
            <Trans>Specs will be auto-applied when you save</Trans>
          </p>
        </div>
        {onApply && (
          <button
            onClick={() => onApply(guidelines)}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
          >
            <Trans>Apply Now</Trans>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <div className="text-xs font-semibold text-gray-500 uppercase mb-1">
            <Trans>US Grade Standard</Trans>
          </div>
          <div className="text-base font-medium text-gray-900">
            {guidelines.us_grade_standard || <Trans>N/A</Trans>}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-gray-500 uppercase mb-1">
            <Trans>Optimum Transit Temp</Trans>
          </div>
          <div className="text-base font-medium text-gray-900">
            {guidelines.optimum_transit_temp_f}°F
            {guidelines.optimum_transit_temp_range && (
              <span className="text-sm text-gray-600 ml-1">
                ({guidelines.optimum_transit_temp_range})
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-primary-200 pt-4">
        <div className="text-xs font-semibold text-gray-500 uppercase mb-2">
          <Trans>Defect Tolerances by Delivery Day</Trans>
        </div>
        <div className="space-y-2">
          {guidelines.delivery_guidelines.map((dayGuidelines) => (
            <div
              key={dayGuidelines.day}
              className="flex items-center justify-between p-2 bg-white rounded border border-gray-200"
            >
              <span className="text-sm font-medium text-gray-700">
                <Trans>Day {dayGuidelines.day}</Trans>:
              </span>
              <div className="flex gap-4 text-xs text-gray-600">
                <span>
                  <Trans>Total</Trans>: {dayGuidelines.total_defects_allowed_percent}%
                </span>
                <span>
                  <Trans>Serious</Trans>: {dayGuidelines.serious_defects_allowed_percent}%
                </span>
                <span>
                  <Trans>Decay</Trans>: {dayGuidelines.decay_allowed_percent}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

