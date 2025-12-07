'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import {
  getCommoditySpecifications,
  type CommoditySpecification,
} from '@/lib/commoditySpecifications';
import CommoditySelector from '@/components/CommoditySelector';

const CONTROL_POINTS = ['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping'] as const;

export default function SpecificationsPage() {
  const router = useRouter();
  const [specifications, setSpecifications] = useState<CommoditySpecification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterCommodity, setFilterCommodity] = useState('');
  const [filterControlPoint, setFilterControlPoint] = useState<string>('');
  const [currentUnitId, setCurrentUnitId] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    // Get user's unit
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      if (user.units && user.units.length > 0) {
        setCurrentUnitId(user.units[0].unitId);
      }
    }

    loadSpecifications();
  }, [filterCommodity, filterControlPoint, currentUnitId]);

  const loadSpecifications = async () => {
    try {
      setLoading(true);
      const specs = await getCommoditySpecifications(
        filterCommodity || undefined,
        filterControlPoint || undefined,
        currentUnitId || undefined
      );
      setSpecifications(specs);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load specifications');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this specification?')) {
      return;
    }

    try {
      await api.delete(`/commodity-specifications/${id}`);
      loadSpecifications();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete specification');
    }
  };

  // Group specifications by commodity
  const groupedByCommodity = specifications.reduce((acc, spec) => {
    if (!acc[spec.commodity]) {
      acc[spec.commodity] = [];
    }
    acc[spec.commodity].push(spec);
    return acc;
  }, {} as Record<string, CommoditySpecification[]>);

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
      <main style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
        <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1><Trans>Commodity Specifications</Trans></h1>
          <button
            onClick={() => router.push('/specifications/new')}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#228B22',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: '600',
            }}
          >
            + <Trans>New Specification</Trans>
          </button>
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

        {/* Filters */}
        <div style={{
          backgroundColor: '#fff',
          padding: '1.5rem',
          borderRadius: '8px',
          border: '1px solid #e0e0e0',
          marginBottom: '2rem',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '1rem',
        }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
              <Trans>Filter by Commodity</Trans>
            </label>
            <CommoditySelector
              value={filterCommodity}
              onChange={setFilterCommodity}
              unitId={currentUnitId || undefined}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
              <Trans>Filter by Control Point</Trans>
            </label>
            <select
              value={filterControlPoint}
              onChange={(e) => setFilterControlPoint(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '1rem',
              }}
            >
              <option value=""><Trans>All Control Points</Trans></option>
              {CONTROL_POINTS.map(cp => (
                <option key={cp} value={cp}><Trans>{cp}</Trans></option>
              ))}
            </select>
          </div>
        </div>

        {/* Specifications List */}
        {Object.keys(groupedByCommodity).length === 0 ? (
          <div style={{
            padding: '3rem',
            textAlign: 'center',
            backgroundColor: '#fff',
            borderRadius: '8px',
            border: '1px solid #e0e0e0',
          }}>
            <p style={{ color: '#666', marginBottom: '1rem' }}>
              <Trans>No specifications found</Trans>
            </p>
            <button
              onClick={() => router.push('/specifications/new')}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: '#228B22',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              <Trans>Create Your First Specification</Trans>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {Object.entries(groupedByCommodity).map(([commodity, specs]) => (
              <div
                key={commodity}
                style={{
                  backgroundColor: '#fff',
                  borderRadius: '8px',
                  border: '1px solid #e0e0e0',
                  overflow: 'hidden',
                }}
              >
                <div style={{
                  padding: '1rem 1.5rem',
                  backgroundColor: '#f5f5f5',
                  borderBottom: '1px solid #e0e0e0',
                  fontWeight: '600',
                  fontSize: '1.1rem',
                }}>
                  {commodity}
                </div>
                <div style={{ padding: '1.5rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
                    {specs.map((spec) => (
                      <div
                        key={spec.id}
                        style={{
                          padding: '1rem',
                          border: '1px solid #e0e0e0',
                          borderRadius: '4px',
                          backgroundColor: '#fafafa',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.75rem' }}>
                          <div>
                            <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                              <Trans>{spec.controlPoint}</Trans>
                            </div>
                            {spec.usGradeStandard && (
                              <div style={{ fontSize: '0.875rem', color: '#666' }}>
                                <Trans>US Grade</Trans>: {spec.usGradeStandard}
                              </div>
                            )}
                            {spec.optimumTransitTemp && (
                              <div style={{ fontSize: '0.875rem', color: '#666' }}>
                                <Trans>Optimum Temp</Trans>: {spec.optimumTransitTemp}°F
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              onClick={() => router.push(`/specifications/${spec.id}`)}
                              style={{
                                padding: '0.25rem 0.5rem',
                                backgroundColor: '#007AFF',
                                color: 'white',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '0.875rem',
                              }}
                            >
                              <Trans>Edit</Trans>
                            </button>
                            <button
                              onClick={() => handleDelete(spec.id)}
                              style={{
                                padding: '0.25rem 0.5rem',
                                backgroundColor: '#ef4444',
                                color: 'white',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '0.875rem',
                              }}
                            >
                              <Trans>Delete</Trans>
                            </button>
                          </div>
                        </div>
                        {spec.defectIds && spec.defectIds.length > 0 && (
                          <div style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem' }}>
                            <Trans>{spec.defectIds.length} defects configured</Trans>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}

