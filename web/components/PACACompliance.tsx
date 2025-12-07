'use client';

import { useEffect, useState } from 'react';
import { calculateCompliance, type PACAComplianceResult } from '@/lib/pacaCompliance';
import Trans from './Trans';
import Card from './ui/Card';

interface PACAComplianceProps {
  commodity: string;
  deliveryDay: number;
  totalQuantity: number;
  defects: Array<{
    defectType: string;
    defectGroup: string;
    quantity: number;
  }>;
}

export default function PACACompliance({
  commodity,
  deliveryDay,
  totalQuantity,
  defects,
}: PACAComplianceProps) {
  const [compliance, setCompliance] = useState<PACAComplianceResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (commodity && deliveryDay && totalQuantity > 0) {
      loadCompliance();
    } else {
      setCompliance(null);
    }
  }, [commodity, deliveryDay, totalQuantity, JSON.stringify(defects)]);

  const loadCompliance = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await calculateCompliance(commodity, deliveryDay, totalQuantity, defects);
      setCompliance(result);
    } catch (err: any) {
      setError(err.message || 'Failed to calculate PACA compliance');
      setCompliance(null);
    } finally {
      setLoading(false);
    }
  };

  if (!commodity || !deliveryDay || totalQuantity <= 0) {
    return null;
  }

  if (loading) {
    return (
      <Card className="p-4 border-gray-200 bg-gray-50">
        <div className="text-sm text-gray-600">
          <Trans>Calculating PACA compliance...</Trans>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-4 border-amber-200 bg-amber-50">
        <div className="text-sm text-amber-700">{error}</div>
      </Card>
    );
  }

  if (!compliance) {
    return (
      <Card className="p-4 border-gray-200 bg-gray-50">
        <div className="text-sm text-gray-600">
          <Trans>PACA guidelines not found for this commodity</Trans>
        </div>
      </Card>
    );
  }

  return (
    <Card className={`p-6 border-2 ${compliance.pass ? 'border-primary-200 bg-primary-50' : 'border-red-200 bg-red-50'}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
          <Trans>PACA Compliance</Trans>
        </h3>
        <div className={`px-4 py-2 rounded-lg font-semibold ${
          compliance.pass
            ? 'bg-primary-600 text-white'
            : 'bg-red-600 text-white'
        }`}>
          {compliance.pass ? <Trans>PASS</Trans> : <Trans>FAIL</Trans>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <div className="text-xs font-semibold text-gray-500 uppercase mb-1">
            <Trans>Commodity</Trans>
          </div>
          <div className="text-base font-medium text-gray-900">{compliance.commodity}</div>
        </div>
        <div>
          <div className="text-xs font-semibold text-gray-500 uppercase mb-1">
            <Trans>Delivery Day</Trans>
          </div>
          <div className="text-base font-medium text-gray-900">
            <Trans>Day {compliance.deliveryDay}</Trans>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 pt-4 mb-4">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">
          <Trans>Defect Summary</Trans>
        </h4>
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600"><Trans>Total Defects</Trans>:</span>
            <span className={`text-sm font-semibold ${
              compliance.totalDefectsPercent <= compliance.totalDefectsAllowed
                ? 'text-primary-600'
                : 'text-red-600'
            }`}>
              {compliance.totalDefects} ({compliance.totalDefectsPercent.toFixed(1)}%)
              <span className="text-gray-500 ml-1">
                / {compliance.totalDefectsAllowed}%
              </span>
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600"><Trans>Serious Defects</Trans>:</span>
            <span className={`text-sm font-semibold ${
              compliance.seriousDefectsPercent <= compliance.seriousDefectsAllowed
                ? 'text-primary-600'
                : 'text-red-600'
            }`}>
              {compliance.seriousDefects} ({compliance.seriousDefectsPercent.toFixed(1)}%)
              <span className="text-gray-500 ml-1">
                / {compliance.seriousDefectsAllowed}%
              </span>
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600"><Trans>Decay</Trans>:</span>
            <span className={`text-sm font-semibold ${
              compliance.decayPercent <= compliance.decayAllowed
                ? 'text-primary-600'
                : 'text-red-600'
            }`}>
              {compliance.decayDefects} ({compliance.decayPercent.toFixed(1)}%)
              <span className="text-gray-500 ml-1">
                / {compliance.decayAllowed}%
              </span>
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600"><Trans>Other Serious Defects</Trans>:</span>
            <span className={`text-sm font-semibold ${
              compliance.otherSeriousDefectsPercent <= compliance.otherSeriousDefectsAllowed
                ? 'text-primary-600'
                : 'text-red-600'
            }`}>
              {compliance.otherSeriousDefects} ({compliance.otherSeriousDefectsPercent.toFixed(1)}%)
              <span className="text-gray-500 ml-1">
                / {compliance.otherSeriousDefectsAllowed}%
              </span>
            </span>
          </div>
        </div>
      </div>

      {compliance.violations.length > 0 && (
        <div className="border-t border-red-200 pt-4">
          <h4 className="text-sm font-semibold text-red-700 mb-2">
            <Trans>Violations</Trans>:
          </h4>
          <ul className="list-disc list-inside space-y-1">
            {compliance.violations.map((violation, index) => (
              <li key={index} className="text-sm text-red-700">
                {violation}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}



