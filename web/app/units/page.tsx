'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import { useTranslation } from '@/contexts/TranslationContext';

interface Unit {
  id: string;
  name: string;
  description?: string;
  _count: {
    users: number;
    inspectionPlans: number;
    inspections: number;
  };
}

export default function UnitsPage() {
  const router = useRouter();
  const { translate, translateBatch } = useTranslation();
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [translatedUnits, setTranslatedUnits] = useState<Unit[]>([]);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    loadUnits();
  }, []);

  useEffect(() => {
    // Translate unit names and descriptions
    if (units.length > 0) {
      translateUnitData();
    }
  }, [units, translate]);

  const loadUnits = async () => {
    try {
      setLoading(true);
      const response = await api.get('/units');
      setUnits(response.data.data || []);
    } catch (error) {
      console.error('Error loading units:', error);
    } finally {
      setLoading(false);
    }
  };

  const translateUnitData = async () => {
    const names = units.map(u => u.name);
    const descriptions = units.map(u => u.description || '');

    const [translatedNames, translatedDescriptions] = await Promise.all([
      translateBatch(names),
      translateBatch(descriptions),
    ]);

    setTranslatedUnits(
      units.map((unit, index) => ({
        ...unit,
        name: translatedNames[index] || unit.name,
        description: translatedDescriptions[index] || unit.description,
      }))
    );
  };

  const handleCreateUnit = () => {
    router.push('/units/new');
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
      <main style={{ padding: '2rem' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '2rem',
        }}>
          <h1><Trans>Units</Trans></h1>
          <button
            onClick={handleCreateUnit}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#007AFF',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: '600',
            }}
          >
            <Trans>New Unit</Trans>
          </button>
        </div>

        <div style={{ display: 'grid', gap: '1rem' }}>
          {(translatedUnits.length > 0 ? translatedUnits : units).map((unit) => (
            <div
              key={unit.id}
              onClick={() => router.push(`/units/${unit.id}`)}
              style={{
                padding: '1.5rem',
                border: '1px solid #e0e0e0',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'box-shadow 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <h3 style={{ marginBottom: '0.5rem' }}>{unit.name}</h3>
              {unit.description && (
                <p style={{ color: '#666', marginBottom: '1rem' }}>{unit.description}</p>
              )}
              <div style={{ display: 'flex', gap: '2rem', fontSize: '0.875rem', color: '#666' }}>
                <span>
                  <Trans>Users</Trans>: {unit._count.users}
                </span>
                <span>
                  <Trans>Plans</Trans>: {unit._count.inspectionPlans}
                </span>
                <span>
                  <Trans>Inspections</Trans>: {unit._count.inspections}
                </span>
              </div>
            </div>
          ))}
        </div>

        {units.length === 0 && (
          <p style={{ textAlign: 'center', color: '#666', marginTop: '2rem' }}>
            <Trans>No units found</Trans>
          </p>
        )}
      </main>
    </>
  );
}

