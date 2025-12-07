'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import { useTranslation } from '@/contexts/TranslationContext';

interface Unit {
  id: string;
  name: string;
  description?: string;
  users: Array<{
    id: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
    role: string;
  }>;
  _count: {
    users: number;
    inspectionPlans: number;
    inspections: number;
  };
}

export default function UnitDetailPage() {
  const router = useRouter();
  const params = useParams();
  const { translate, translateBatch } = useTranslation();
  const [unit, setUnit] = useState<Unit | null>(null);
  const [loading, setLoading] = useState(true);
  const [translatedName, setTranslatedName] = useState('');
  const [translatedDescription, setTranslatedDescription] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    loadUnit();
  }, [params.id]);

  useEffect(() => {
    if (unit) {
      translate(unit.name).then(setTranslatedName);
      if (unit.description) {
        translate(unit.description).then(setTranslatedDescription);
      }
    }
  }, [unit, translate]);

  const loadUnit = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/units/${params.id}`);
      setUnit(response.data.data);
    } catch (error) {
      console.error('Error loading unit:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = () => {
    router.push(`/units/${params.id}/edit`);
  };

  const handleAssignUser = () => {
    // TODO: Open user assignment modal
    alert('User assignment feature coming soon');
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

  if (!unit) {
    return (
      <>
        <Navigation />
        <div style={{ padding: '2rem' }}>
          <Trans>Unit not found</Trans>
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
          <div>
            <h1>{translatedName || unit.name}</h1>
            {unit.description && (
              <p style={{ color: '#666', marginTop: '0.5rem' }}>
                {translatedDescription || unit.description}
              </p>
            )}
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={handleAssignUser}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: '#007AFF',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              <Trans>Assign User</Trans>
            </button>
            <button
              onClick={handleEdit}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: '#fff',
                color: '#007AFF',
                border: '1px solid #007AFF',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              <Trans>Edit</Trans>
            </button>
          </div>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '1rem',
          marginBottom: '2rem',
        }}>
          <div style={{
            padding: '1.5rem',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px',
          }}>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
              {unit._count.users}
            </div>
            <div style={{ color: '#666' }}><Trans>Users</Trans></div>
          </div>
          <div style={{
            padding: '1.5rem',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px',
          }}>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
              {unit._count.inspectionPlans}
            </div>
            <div style={{ color: '#666' }}><Trans>Inspection Plans</Trans></div>
          </div>
          <div style={{
            padding: '1.5rem',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px',
          }}>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
              {unit._count.inspections}
            </div>
            <div style={{ color: '#666' }}><Trans>Inspections</Trans></div>
          </div>
        </div>

        <div>
          <h2 style={{ marginBottom: '1rem' }}><Trans>Assigned Users</Trans></h2>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            backgroundColor: '#fff',
            borderRadius: '8px',
            overflow: 'hidden',
          }}>
            <thead>
              <tr style={{ backgroundColor: '#f5f5f5' }}>
                <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '1px solid #e0e0e0' }}>
                  <Trans>Name</Trans>
                </th>
                <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '1px solid #e0e0e0' }}>
                  <Trans>Email</Trans>
                </th>
                <th style={{ padding: '1rem', textAlign: 'left', borderBottom: '1px solid #e0e0e0' }}>
                  <Trans>Role</Trans>
                </th>
              </tr>
            </thead>
            <tbody>
              {unit.users.map((userUnit) => (
                <tr key={userUnit.id}>
                  <td style={{ padding: '1rem', borderBottom: '1px solid #e0e0e0' }}>
                    {userUnit.user.name}
                  </td>
                  <td style={{ padding: '1rem', borderBottom: '1px solid #e0e0e0' }}>
                    {userUnit.user.email}
                  </td>
                  <td style={{ padding: '1rem', borderBottom: '1px solid #e0e0e0' }}>
                    {userUnit.role}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {unit.users.length === 0 && (
            <p style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
              <Trans>No users assigned to this unit</Trans>
            </p>
          )}
        </div>
      </main>
    </>
  );
}

