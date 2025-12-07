'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Logo from '@/components/Logo';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Check if user is logged in
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
    }
  }, [router]);

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center mb-12">
            <div className="flex justify-center mb-6">
              <Logo width={320} height={96} variant="full" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
            <Card hover className="text-center p-6">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                <Trans>Inspections</Trans>
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                <Trans>View and manage all inspections</Trans>
              </p>
              <Button asChild variant="primary" size="sm" className="w-full">
                <Link href="/inspections">
                  <Trans>View Inspections</Trans>
                </Link>
              </Button>
            </Card>

            <Card hover className="text-center p-6">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                <Trans>Inspection Plans</Trans>
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                <Trans>Create and customize inspection templates</Trans>
              </p>
              <Button asChild variant="secondary" size="sm" className="w-full">
                <Link href="/inspection-plans">
                  <Trans>Manage Plans</Trans>
                </Link>
              </Button>
            </Card>

            <Card hover className="text-center p-6">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                <Trans>Lookups</Trans>
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                <Trans>Manage reference data and lists</Trans>
              </p>
              <Button asChild variant="secondary" size="sm" className="w-full">
                <Link href="/lookups">
                  <Trans>Manage Lookups</Trans>
                </Link>
              </Button>
            </Card>

            <Card hover className="text-center p-6">
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                <Trans>Dashboard</Trans>
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                <Trans>View analytics and insights</Trans>
              </p>
              <Button asChild variant="secondary" size="sm" className="w-full">
                <Link href="/dashboard">
                  <Trans>View Dashboard</Trans>
                </Link>
              </Button>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}

