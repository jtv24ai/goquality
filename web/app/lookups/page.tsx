'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';

interface Lookup {
  id: string;
  type: string;
  name: string;
  code?: string;
}

export default function LookupsPage() {
  const [lookups, setLookups] = useState<Lookup[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>('');

  useEffect(() => {
    loadLookups();
  }, [selectedType]);

  const loadLookups = async () => {
    try {
      setLoading(true);
      const params = selectedType ? { type: selectedType } : {};
      const response = await api.get('/lookups', { params });
      setLookups(response.data.data || []);
    } catch (error) {
      console.error('Error loading lookups:', error);
    } finally {
      setLoading(false);
    }
  };

  const lookupTypes = ['Customer', 'Grower', 'Supplier', 'Facility', 'Variety', 'Commodity'];

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div style={{ padding: '2rem' }}>
      <h1>Lookups</h1>
      <div style={{ marginTop: '1rem', marginBottom: '2rem' }}>
        <label style={{ marginRight: '8px' }}>Filter by type:</label>
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
        >
          <option value="">All Types</option>
          {lookupTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #e0e0e0' }}>
            <th style={{ padding: '12px', textAlign: 'left' }}>Type</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Name</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Code</th>
          </tr>
        </thead>
        <tbody>
          {lookups.map((lookup) => (
            <tr key={lookup.id} style={{ borderBottom: '1px solid #e0e0e0' }}>
              <td style={{ padding: '12px' }}>{lookup.type}</td>
              <td style={{ padding: '12px' }}>{lookup.name}</td>
              <td style={{ padding: '12px' }}>{lookup.code || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {lookups.length === 0 && (
        <p style={{ marginTop: '2rem', color: '#666' }}>No lookups found</p>
      )}
    </div>
  );
}

