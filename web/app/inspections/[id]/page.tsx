'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import { useTranslation } from '@/contexts/TranslationContext';
import PACACompliance from '@/components/PACACompliance';

interface InspectionValue {
  field: {
    spec: {
      name: string;
      type: string;
    };
  };
  value: string | null;
}

interface Inspection {
  id: string;
  plan: {
    name: string;
    commodity?: string;
    controlPoint?: string;
  };
  deliveryDay?: number;
  values: InspectionValue[];
  inspectors: Array<{
    inspector: {
      name: string;
      email: string;
    };
  }>;
  photos: Array<{
    id: string;
    url: string;
    thumbnailUrl?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export default function InspectionDetailPage() {
  const router = useRouter();
  const params = useParams();
  const { translate, translateBatch } = useTranslation();
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [loading, setLoading] = useState(true);
  const [translatedValues, setTranslatedValues] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    loadInspection();
  }, [params.id]);

  useEffect(() => {
    if (inspection) {
      translateInspectionData();
    }
  }, [inspection, translate]);

  const loadInspection = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/inspections/${params.id}`);
      setInspection(response.data.data);
    } catch (error) {
      console.error('Error loading inspection:', error);
    } finally {
      setLoading(false);
    }
  };

  const translateInspectionData = async () => {
    if (!inspection) return;

    const texts: string[] = [];
    const keys: string[] = [];

    inspection.values.forEach((val) => {
      if (val.value) {
        try {
          const parsed = JSON.parse(val.value);
          if (typeof parsed === 'string') {
            texts.push(parsed);
            keys.push(val.field.spec.name);
          }
        } catch {
          // Not JSON, treat as string
          texts.push(val.value);
          keys.push(val.field.spec.name);
        }
      }
    });

    if (texts.length > 0) {
      const translations = await translateBatch(texts);
      const newMap = new Map<string, string>();
      keys.forEach((key, index) => {
        newMap.set(key, translations[index]);
      });
      setTranslatedValues(newMap);
    }
  };

  const formatValue = (value: string | null, type: string): string => {
    if (!value) return '-';
    
    try {
      const parsed = JSON.parse(value);
      switch (type) {
        case 'Date':
          return new Date(parsed).toLocaleDateString();
        case 'Boolean':
          return parsed ? 'Yes' : 'No';
        case 'Decimal':
        case 'Integer':
          return parsed.toString();
        default:
          return parsed.toString();
      }
    } catch {
      return value;
    }
  };

  // Extract defect data from inspection values for PACA compliance
  const extractDefectData = () => {
    if (!inspection || !inspection.plan.commodity) return null;

    let totalQuantity = 0;
    let deliveryDay = inspection.deliveryDay || 1;
    const defects: Array<{ defectType: string; defectGroup: string; quantity: number }> = [];

    inspection.values.forEach((val) => {
      if (!val.value) return;

      try {
        const parsed = JSON.parse(val.value);
        const fieldName = val.field.spec.name.toLowerCase();

        // Get total quantity
        if (fieldName.includes('total') && (fieldName.includes('quantity') || fieldName.includes('inspected'))) {
          totalQuantity = Number(parsed) || 0;
        }

        // Get delivery day
        if (fieldName.includes('delivery') && fieldName.includes('day')) {
          const day = Number(parsed);
          if (day >= 1 && day <= 5) {
            deliveryDay = day;
          }
        }

        // Extract defects - look for fields with defect-related names
        if (fieldName.includes('defect') || fieldName.includes('decay') || 
            fieldName.includes('rot') || fieldName.includes('damage') ||
            fieldName.includes('discoloration') || fieldName.includes('bruis')) {
          const quantity = Number(parsed) || 0;
          if (quantity > 0) {
            // Try to determine defect group from field name
            let defectGroup = 'Quality Defects';
            if (fieldName.includes('decay') || fieldName.includes('rot')) {
              defectGroup = 'Decay';
            } else if (fieldName.includes('discoloration') || fieldName.includes('color')) {
              defectGroup = 'Discoloration';
            } else if (fieldName.includes('damage') || fieldName.includes('bruis') || 
                       fieldName.includes('cut') || fieldName.includes('split')) {
              defectGroup = 'Physical Damage';
            }

            defects.push({
              defectType: val.field.spec.name,
              defectGroup,
              quantity,
            });
          }
        }
      } catch {
        // Not JSON, skip
      }
    });

    if (totalQuantity <= 0) return null;

    return {
      commodity: inspection.plan.commodity,
      deliveryDay,
      totalQuantity,
      defects,
    };
  };

  const defectData = extractDefectData();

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

  if (!inspection) {
    return (
      <>
        <Navigation />
        <div style={{ padding: '2rem' }}>
          <Trans>Inspection not found</Trans>
        </div>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <main style={{ padding: '2rem' }}>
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
          <h1>{inspection.plan.name}</h1>
          <p style={{ color: '#666', marginTop: '0.5rem' }}>
            <Trans>Created</Trans>: {new Date(inspection.createdAt).toLocaleString()}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
          <div>
            <h2 style={{ marginBottom: '1rem' }}><Trans>Inspection Data</Trans></h2>
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
            }}>
              {inspection.values.map((val, index) => (
                <div key={index} style={{
                  padding: '1rem',
                  borderBottom: index < inspection.values.length - 1 ? '1px solid #e0e0e0' : 'none',
                }}>
                  <div style={{ fontWeight: '600', marginBottom: '0.5rem', color: '#333' }}>
                    {val.field.spec.name}
                  </div>
                  <div style={{ color: '#666' }}>
                    {translatedValues.get(val.field.spec.name) || formatValue(val.value, val.field.spec.type)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 style={{ marginBottom: '1rem' }}><Trans>Details</Trans></h2>
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              marginBottom: '1.5rem',
            }}>
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                  <Trans>Commodity</Trans>
                </div>
                <div style={{ color: '#666' }}>
                  {inspection.plan.commodity || '-'}
                </div>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                  <Trans>Control Point</Trans>
                </div>
                <div style={{ color: '#666' }}>
                  {inspection.plan.controlPoint || '-'}
                </div>
              </div>
              {inspection.deliveryDay && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                    <Trans>Delivery Day</Trans>
                  </div>
                  <div style={{ color: '#666' }}>
                    <Trans>Day {inspection.deliveryDay}</Trans>
                  </div>
                </div>
              )}
              <div>
                <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>
                  <Trans>Inspectors</Trans>
                </div>
                {inspection.inspectors.map((insp, index) => (
                  <div key={index} style={{ color: '#666', marginBottom: '0.25rem' }}>
                    {insp.inspector.name} ({insp.inspector.email})
                  </div>
                ))}
              </div>
            </div>

            {defectData && (
              <div style={{ marginBottom: '1.5rem' }}>
                <PACACompliance
                  commodity={defectData.commodity}
                  deliveryDay={defectData.deliveryDay}
                  totalQuantity={defectData.totalQuantity}
                  defects={defectData.defects}
                />
              </div>
            )}

            {inspection.photos.length > 0 && (
              <div>
                <h3 style={{ marginBottom: '1rem' }}><Trans>Photos</Trans></h3>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '1rem',
                }}>
                  {inspection.photos.map((photo) => (
                    <img
                      key={photo.id}
                      src={photo.thumbnailUrl || photo.url}
                      alt="Inspection photo"
                      style={{
                        width: '100%',
                        borderRadius: '8px',
                        border: '1px solid #e0e0e0',
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

