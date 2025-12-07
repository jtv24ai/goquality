'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';

interface InspectionPlan {
  id: string;
  name: string;
  commodity?: string;
  controlPoint?: string;
  _count: {
    inspections: number;
  };
}

export default function InspectionPlansPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<InspectionPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }
    loadPlans();
  }, []);

  const loadPlans = async () => {
    try {
      setLoading(true);
      const response = await api.get('/inspection-plans');
      setPlans(response.data.data || []);
    } catch (error) {
      console.error('Error loading inspection plans:', error);
    } finally {
      setLoading(false);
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
      <div style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <h1><Trans>Inspection Plans</Trans></h1>
          <button
            onClick={() => router.push('/inspection-plans/new/builder')}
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
            + <Trans>New Plan</Trans>
          </button>
        </div>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {plans.map((plan) => (
            <div
              key={plan.id}
              style={{
                padding: '1.5rem',
                border: '1px solid #e0e0e0',
                borderRadius: '8px',
                backgroundColor: '#fff',
                cursor: 'pointer',
                transition: 'box-shadow 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = 'none';
              }}
              onClick={() => router.push(`/inspection-plans/${plan.id}/builder`)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div style={{ flex: 1 }}>
                  <h3 style={{ marginBottom: '0.5rem' }}>{plan.name}</h3>
                  <p style={{ color: '#666', marginBottom: '0.5rem', fontSize: '0.875rem' }}>
                    {plan.commodity && <><Trans>Commodity</Trans>: {plan.commodity}</>}
                    {plan.commodity && plan.controlPoint && ' • '}
                    {plan.controlPoint && <><Trans>Control Point</Trans>: {plan.controlPoint}</>}
                  </p>
                  <p style={{ color: '#666', fontSize: '0.875rem' }}>
                    <Trans>Inspections</Trans>: {plan._count.inspections}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/inspection-plans/${plan.id}/builder`);
                    }}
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
                    <Trans>Edit</Trans>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        {plans.length === 0 && (
          <p style={{ textAlign: 'center', color: '#666', marginTop: '2rem' }}>
            <Trans>No inspection plans found</Trans>
          </p>
        )}
      </div>
    </>
  );
}

