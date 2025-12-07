'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import SimpleChart from '@/components/SimpleChart';
import Card from '@/components/ui/Card';

interface DashboardStats {
  totalInspections: number;
  inspectionsByUnit: Array<{ unitId: string; unitName: string; count: number }>;
  inspectionsByCommodity: Array<{ commodity: string; count: number }>;
  inspectionsByControlPoint: Array<{ controlPoint: string; count: number }>;
  inspectionsOverTime: Array<{ date: string; count: number }>;
}

interface SupplierPerformance {
  name: string;
  totalInspections: number;
  averageQualityScore: number;
  totalDefects: number;
  passRate: number;
}

interface QualityMetrics {
  totalInspections: number;
  passRate: number;
  defectRate: number;
  averageQualityScore: number;
  totalDefects: number;
  averageDefectsPerInspection: number;
  inspectionsWithDefects: number;
  passCount: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [supplierPerformance, setSupplierPerformance] = useState<SupplierPerformance[]>([]);
  const [qualityMetrics, setQualityMetrics] = useState<QualityMetrics | null>(null);
  const [dateRange, setDateRange] = useState({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    to: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    loadDashboardData();
  }, [dateRange]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      const params = new URLSearchParams();
      if (dateRange.from) params.append('from', dateRange.from);
      if (dateRange.to) params.append('to', dateRange.to);

      const [statsRes, supplierRes, qualityRes] = await Promise.all([
        api.get(`/analytics/dashboard?${params.toString()}`),
        api.get(`/analytics/supplier-performance?${params.toString()}`),
        api.get(`/analytics/quality-metrics?${params.toString()}`),
      ]);

      setDashboardStats(statsRes.data.data);
      setSupplierPerformance(supplierRes.data.data || []);
      setQualityMetrics(qualityRes.data.data);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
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
      <main className="min-h-screen bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-6" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              <Trans>Dashboard</Trans>
            </h1>
            <div className="flex gap-4 items-center">
              <input
                type="date"
                value={dateRange.from}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDateRange({ ...dateRange, from: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 text-sm font-medium"
              />
              <span className="text-gray-600 font-medium"><Trans>to</Trans></span>
              <input
                type="date"
                value={dateRange.to}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDateRange({ ...dateRange, to: e.target.value })}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 text-sm font-medium"
              />
            </div>
          </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              {dashboardStats?.totalInspections || 0}
            </div>
            <div className="text-sm font-medium text-gray-600">
              <Trans>Total Inspections</Trans>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="text-3xl font-bold text-primary-600 mb-1" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              {qualityMetrics?.passRate.toFixed(1) || 0}%
            </div>
            <div className="text-sm font-medium text-gray-600">
              <Trans>Pass Rate</Trans>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
            </div>
            <div className="text-3xl font-bold text-amber-600 mb-1" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              {qualityMetrics?.averageQualityScore.toFixed(1) || 0}
            </div>
            <div className="text-sm font-medium text-gray-600">
              <Trans>Avg Quality Score</Trans>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            </div>
            <div className="text-3xl font-bold text-red-600 mb-1" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              {qualityMetrics?.totalDefects || 0}
            </div>
            <div className="text-sm font-medium text-gray-600">
              <Trans>Total Defects</Trans>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Inspections Over Time */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              <Trans>Inspections Over Time</Trans>
            </h2>
            {dashboardStats?.inspectionsOverTime && dashboardStats.inspectionsOverTime.length > 0 ? (
              <SimpleChart
                type="line"
                data={dashboardStats.inspectionsOverTime.map((item: { date: string; count: number }) => ({
                  label: new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                  value: item.count,
                }))}
                height={250}
              />
            ) : (
              <div className="flex items-center justify-center h-[250px] text-gray-400">
                <Trans>No data available</Trans>
              </div>
            )}
          </Card>

          {/* Inspections by Control Point */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              <Trans>Inspections by Control Point</Trans>
            </h2>
            {dashboardStats?.inspectionsByControlPoint && dashboardStats.inspectionsByControlPoint.length > 0 ? (
              <SimpleChart
                type="pie"
                data={dashboardStats.inspectionsByControlPoint.map((item: { controlPoint: string; count: number }) => ({
                  label: item.controlPoint,
                  value: item.count,
                }))}
                height={250}
              />
            ) : (
              <div className="flex items-center justify-center h-[250px] text-gray-400">
                <Trans>No data available</Trans>
              </div>
            )}
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Inspections by Commodity */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              <Trans>Inspections by Commodity</Trans>
            </h2>
            {dashboardStats?.inspectionsByCommodity && dashboardStats.inspectionsByCommodity.length > 0 ? (
              <SimpleChart
                type="bar"
                data={dashboardStats.inspectionsByCommodity.map((item: { commodity: string; count: number }) => ({
                  label: item.commodity,
                  value: item.count,
                }))}
                height={250}
              />
            ) : (
              <div className="flex items-center justify-center h-[250px] text-gray-400">
                <Trans>No data available</Trans>
              </div>
            )}
          </Card>

          {/* Quality Metrics */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              <Trans>Quality Metrics</Trans>
            </h2>
            {qualityMetrics ? (
              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-600 font-medium"><Trans>Pass Rate</Trans>:</span>
                  <span className="text-lg font-semibold text-primary-600">{qualityMetrics.passRate.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-600 font-medium"><Trans>Defect Rate</Trans>:</span>
                  <span className="text-lg font-semibold text-red-600">
                    {qualityMetrics.defectRate.toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-600 font-medium"><Trans>Average Quality Score</Trans>:</span>
                  <span className="text-lg font-semibold text-gray-900">
                    {qualityMetrics.averageQualityScore.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-600 font-medium"><Trans>Avg Defects per Inspection</Trans>:</span>
                  <span className="text-lg font-semibold text-gray-900">
                    {qualityMetrics.averageDefectsPerInspection.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-600 font-medium"><Trans>Inspections with Defects</Trans>:</span>
                  <span className="text-lg font-semibold text-gray-900">
                    {qualityMetrics.inspectionsWithDefects} / {qualityMetrics.totalInspections}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-[200px] text-gray-400">
                <Trans>No data available</Trans>
              </div>
            )}
          </Card>
        </div>

        {/* Supplier Performance */}
        <Card className="p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
            <Trans>Supplier Performance</Trans>
          </h2>
          {supplierPerformance.length > 0 ? (
            <>
              <div className="mb-6">
                <SimpleChart
                  type="bar"
                  data={supplierPerformance.slice(0, 10).map((item: SupplierPerformance) => ({
                    label: item.name,
                    value: item.totalInspections,
                  }))}
                  height={200}
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b-2 border-gray-200 bg-gray-50">
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700"><Trans>Supplier</Trans></th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700"><Trans>Inspections</Trans></th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700"><Trans>Avg Quality Score</Trans></th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700"><Trans>Total Defects</Trans></th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700"><Trans>Pass Rate</Trans></th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierPerformance.map((supplier: SupplierPerformance, index: number) => (
                      <tr key={index} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-gray-900 font-medium">{supplier.name}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{supplier.totalInspections}</td>
                        <td className="px-4 py-3 text-sm text-gray-700 font-medium">
                          {supplier.averageQualityScore.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700">{supplier.totalDefects}</td>
                        <td className="px-4 py-3 text-sm">
                          <span className={`font-semibold ${
                            supplier.passRate >= 90 ? 'text-primary-600' : 
                            supplier.passRate >= 70 ? 'text-amber-600' : 'text-red-600'
                          }`}>
                            {supplier.passRate.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-gray-400">
              <Trans>No supplier performance data available</Trans>
            </div>
          )}
        </Card>

        {/* Inspections by Unit (if org admin) */}
        {dashboardStats && dashboardStats.inspectionsByUnit.length > 0 && (
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
              <Trans>Inspections by Unit</Trans>
            </h2>
            <SimpleChart
              type="bar"
              data={dashboardStats.inspectionsByUnit.map((item: { unitId: string; unitName: string; count: number }) => ({
                label: item.unitName,
                value: item.count,
              }))}
              height={200}
            />
          </Card>
        )}
        </div>
      </main>
    </>
  );
}

