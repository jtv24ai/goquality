'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import AdvancedFilters from '@/components/AdvancedFilters';
import { downloadCSV, downloadExcel, formatDateForExport } from '@/lib/export';

interface Inspection {
  id: string;
  plan: {
    name: string;
    commodity?: string;
    controlPoint?: string;
  };
  unit?: {
    id: string;
    name: string;
  };
  createdAt: string;
  inspectors: Array<{
    inspector: {
      id: string;
      name: string;
      email: string;
    };
  }>;
}

interface FilterOptions {
  from?: string;
  to?: string;
  unitId?: string;
  commodity?: string;
  controlPoint?: string;
  inspectorId?: string;
  search?: string;
}

export default function InspectionsPage() {
  const router = useRouter();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<FilterOptions>({});
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(20);
  const [units, setUnits] = useState<Array<{ id: string; name: string }>>([]);
  const [inspectors, setInspectors] = useState<Array<{ id: string; name: string }>>([]);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    // Load user info
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setUser(userData);
      if (userData.isOrgAdmin) {
        loadUnits();
      }
    }

    loadInspections();
    loadInspectors();
  }, []);

  useEffect(() => {
    loadInspections();
    setCurrentPage(1); // Reset to first page when filters change
  }, [filters, sortBy, sortOrder]);

  const loadInspections = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      if (filters.from) params.append('from', filters.from);
      if (filters.to) params.append('to', filters.to);
      if (filters.unitId) params.append('unitId', filters.unitId);
      if (filters.commodity) params.append('commodity', filters.commodity);
      if (filters.controlPoint) params.append('controlPoint', filters.controlPoint);
      if (filters.inspectorId) params.append('inspectorId', filters.inspectorId);

      const queryString = params.toString();
      const response = await api.get(`/inspections${queryString ? `?${queryString}` : ''}`);
      let data = response.data.data || [];

      // Client-side search filtering
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        data = data.filter((inspection: Inspection) => 
          inspection.id.toLowerCase().includes(searchLower) ||
          inspection.plan.name.toLowerCase().includes(searchLower)
        );
      }

      // Client-side sorting
      data.sort((a: Inspection, b: Inspection) => {
        let aValue: any;
        let bValue: any;

        switch (sortBy) {
          case 'createdAt':
            aValue = new Date(a.createdAt).getTime();
            bValue = new Date(b.createdAt).getTime();
            break;
          case 'plan':
            aValue = a.plan.name.toLowerCase();
            bValue = b.plan.name.toLowerCase();
            break;
          case 'commodity':
            aValue = (a.plan.commodity || '').toLowerCase();
            bValue = (b.plan.commodity || '').toLowerCase();
            break;
          default:
            aValue = a[sortBy as keyof Inspection];
            bValue = b[sortBy as keyof Inspection];
        }

        if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });

      setInspections(data);
    } catch (error) {
      console.error('Error loading inspections:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUnits = async () => {
    try {
      const response = await api.get('/units');
      setUnits(response.data.data || []);
    } catch (error) {
      console.error('Error loading units:', error);
    }
  };

  const loadInspectors = async () => {
    try {
      // Get unique inspectors from inspections
      const response = await api.get('/inspections');
      const allInspections = response.data.data || [];
      const inspectorMap = new Map<string, { id: string; name: string }>();
      
      allInspections.forEach((inspection: Inspection) => {
        inspection.inspectors.forEach(({ inspector }) => {
          if (!inspectorMap.has(inspector.id)) {
            inspectorMap.set(inspector.id, {
              id: inspector.id,
              name: inspector.name,
            });
          }
        });
      });

      setInspectors(Array.from(inspectorMap.values()));
    } catch (error) {
      console.error('Error loading inspectors:', error);
    }
  };

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Plan Name',
      'Commodity',
      'Control Point',
      'Unit',
      'Inspectors',
      'Date',
    ];

    const rows = inspections.map(inspection => [
      inspection.id,
      inspection.plan.name,
      inspection.plan.commodity || '',
      inspection.plan.controlPoint || '',
      inspection.unit?.name || '',
      inspection.inspectors.map(i => i.inspector.name).join('; '),
      formatDateForExport(inspection.createdAt),
    ]);

    downloadCSV({ headers, rows }, `inspections_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const handleExportExcel = () => {
    const headers = [
      'ID',
      'Plan Name',
      'Commodity',
      'Control Point',
      'Unit',
      'Inspectors',
      'Date',
    ];

    const rows = inspections.map(inspection => [
      inspection.id,
      inspection.plan.name,
      inspection.plan.commodity || '',
      inspection.plan.controlPoint || '',
      inspection.unit?.name || '',
      inspection.inspectors.map(i => i.inspector.name).join('; '),
      formatDateForExport(inspection.createdAt),
    ]);

    downloadExcel({ headers, rows }, `inspections_${new Date().toISOString().split('T')[0]}.xls`);
  };

  // Pagination
  const paginatedInspections = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return inspections.slice(start, end);
  }, [inspections, currentPage, pageSize]);

  const totalPages = Math.ceil(inspections.length / pageSize);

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

  const SortableHeader = ({ column, children }: { column: string; children: React.ReactNode }) => (
    <th
      style={{
        padding: '12px',
        textAlign: 'left',
        cursor: 'pointer',
        userSelect: 'none',
      }}
      onClick={() => handleSort(column)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        {children}
        {sortBy === column && (
          <span>{sortOrder === 'asc' ? '↑' : '↓'}</span>
        )}
      </div>
    </th>
  );

  return (
    <>
      <Navigation />
      <div style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h1><Trans>Inspections</Trans></h1>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => router.push('/inspections/new')}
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
              + <Trans>New Inspection</Trans>
            </button>
            <button
              onClick={handleExportCSV}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#fff',
                border: '1px solid #ddd',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              📥 <Trans>Export CSV</Trans>
            </button>
            <button
              onClick={handleExportExcel}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#fff',
                border: '1px solid #ddd',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              📊 <Trans>Export Excel</Trans>
            </button>
          </div>
        </div>

        <AdvancedFilters
          filters={filters}
          onFiltersChange={setFilters}
          units={units}
          inspectors={inspectors}
          showUnitFilter={user?.isOrgAdmin}
        />

        <div style={{
          backgroundColor: '#fff',
          borderRadius: '8px',
          border: '1px solid #e0e0e0',
          overflow: 'hidden',
        }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e0e0e0', backgroundColor: '#f5f5f5' }}>
                <SortableHeader column="id">
                  <Trans>ID</Trans>
                </SortableHeader>
                <SortableHeader column="plan">
                  <Trans>Plan</Trans>
                </SortableHeader>
                <SortableHeader column="commodity">
                  <Trans>Commodity</Trans>
                </SortableHeader>
                <SortableHeader column="controlPoint">
                  <Trans>Control Point</Trans>
                </SortableHeader>
                {user?.isOrgAdmin && (
                  <th style={{ padding: '12px', textAlign: 'left' }}>
                    <Trans>Unit</Trans>
                  </th>
                )}
                <th style={{ padding: '12px', textAlign: 'left' }}>
                  <Trans>Inspectors</Trans>
                </th>
                <SortableHeader column="createdAt">
                  <Trans>Date</Trans>
                </SortableHeader>
                <th style={{ padding: '12px', textAlign: 'left' }}>
                  <Trans>Actions</Trans>
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedInspections.map((inspection) => (
                <tr 
                  key={inspection.id} 
                  style={{ borderBottom: '1px solid #e0e0e0', cursor: 'pointer' }}
                  onClick={() => router.push(`/inspections/${inspection.id}`)}
                >
                  <td style={{ padding: '12px', fontSize: '0.875rem', color: '#666' }}>
                    {inspection.id.substring(0, 8)}...
                  </td>
                  <td style={{ padding: '12px' }}>{inspection.plan.name}</td>
                  <td style={{ padding: '12px' }}>{inspection.plan.commodity || '-'}</td>
                  <td style={{ padding: '12px' }}>{inspection.plan.controlPoint || '-'}</td>
                  {user?.isOrgAdmin && (
                    <td style={{ padding: '12px' }}>
                      {inspection.unit?.name || '-'}
                    </td>
                  )}
                  <td style={{ padding: '12px' }}>
                    {inspection.inspectors.map(i => i.inspector.name).join(', ')}
                  </td>
                  <td style={{ padding: '12px' }}>
                    {new Date(inspection.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '12px' }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/inspections/${inspection.id}`);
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
                      <Trans>View</Trans>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {inspections.length === 0 && !loading && (
          <p style={{ marginTop: '2rem', color: '#666', textAlign: 'center' }}>
            <Trans>No inspections found</Trans>
          </p>
        )}

        {totalPages > 1 && (
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '0.5rem',
            marginTop: '1.5rem',
          }}>
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: currentPage === 1 ? '#f5f5f5' : '#fff',
                border: '1px solid #ddd',
                borderRadius: '4px',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                opacity: currentPage === 1 ? 0.5 : 1,
              }}
            >
              ← <Trans>Previous</Trans>
            </button>
            <span style={{ padding: '0.5rem 1rem' }}>
              <Trans>Page</Trans> {currentPage} <Trans>of</Trans> {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: currentPage === totalPages ? '#f5f5f5' : '#fff',
                border: '1px solid #ddd',
                borderRadius: '4px',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                opacity: currentPage === totalPages ? 0.5 : 1,
              }}
            >
              <Trans>Next</Trans> →
            </button>
          </div>
        )}

        {inspections.length > 0 && (
          <p style={{ marginTop: '1rem', color: '#666', fontSize: '0.875rem', textAlign: 'center' }}>
            <Trans>Showing</Trans> {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, inspections.length)} <Trans>of</Trans> {inspections.length} <Trans>inspections</Trans>
          </p>
        )}
      </div>
    </>
  );
}

