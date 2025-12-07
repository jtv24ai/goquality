'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useUser, useClerk } from '@clerk/nextjs';
import LanguageSelector from './LanguageSelector';
import { useTranslation } from '@/contexts/TranslationContext';
import Trans from './Trans';
import Button from './ui/Button';
import Logo from './Logo';
import api from '@/lib/api';

export default function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const { translate } = useTranslation();
  const { user: clerkUser, isLoaded: clerkLoaded } = useUser();
  const { signOut } = useClerk();
  const [user, setUser] = useState<any>(null);
  const [units, setUnits] = useState<any[]>([]);
  const [currentUnit, setCurrentUnit] = useState<string>('');

  useEffect(() => {
    const loadUserData = async () => {
      // Try Clerk first
      if (clerkUser && clerkLoaded) {
        try {
          const response = await api.get('/auth/me');
          if (response.data.success) {
            const userData = response.data.data;
            setUser(userData);
            setUnits(userData.units || []);
            if (userData.units && userData.units.length > 0) {
              setCurrentUnit(userData.units[0].unitId);
            }
          }
        } catch (error) {
          console.error('Failed to load user data:', error);
        }
      } else {
        // Fallback to localStorage for backward compatibility
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const userData = JSON.parse(userStr);
          setUser(userData);
          setUnits(userData.units || []);
          if (userData.units && userData.units.length > 0) {
            setCurrentUnit(userData.units[0].unitId);
          }
        }
      }
    };

    loadUserData();
  }, [clerkUser, clerkLoaded]);

  const handleLogout = async () => {
    // Clear localStorage
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    
    // Sign out from Clerk
    if (signOut) {
      await signOut();
    }
    
    router.push('/login');
  };

  const isActive = (path: string) => pathname === path;

  return (
    <nav className="bg-white/95 backdrop-blur-md sticky top-0 z-50 border-b border-gray-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-8">
            <Link 
              href="/" 
              className="flex items-center hover:opacity-80 transition-opacity"
            >
              <Logo width={140} height={42} variant="full" />
            </Link>
            
            {user && (
              <div className="hidden md:flex items-center space-x-1">
                <Link
                  href="/inspections"
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive('/inspections')
                      ? 'bg-primary-50 text-primary-700 border border-primary-200 font-semibold'
                      : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                  }`}
                >
                  <Trans>Inspections</Trans>
                </Link>
                <Link
                  href="/inspection-plans"
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive('/inspection-plans')
                      ? 'bg-primary-50 text-primary-700 border border-primary-200 font-semibold'
                      : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                  }`}
                >
                  <Trans>Inspection Plans</Trans>
                </Link>
                <Link
                  href="/lookups"
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive('/lookups')
                      ? 'bg-primary-50 text-primary-700 border border-primary-200 font-semibold'
                      : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                  }`}
                >
                  <Trans>Lookups</Trans>
                </Link>
                <Link
                  href="/specifications"
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    pathname?.startsWith('/specifications')
                      ? 'bg-primary-50 text-primary-700 border border-primary-200 font-semibold'
                      : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                  }`}
                >
                  <Trans>Specifications</Trans>
                </Link>
                <Link
                  href="/dashboard"
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive('/dashboard')
                      ? 'bg-primary-50 text-primary-700 border border-primary-200 font-semibold'
                      : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                  }`}
                >
                  <Trans>Dashboard</Trans>
                </Link>
                {(user.isOrgAdmin || user.role === 'UNIT_ADMIN') && (
                  <Link
                    href="/units"
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                      isActive('/units')
                        ? 'bg-primary-50 text-primary-700 border border-primary-200 font-semibold'
                        : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                    }`}
                  >
                    <Trans>Units</Trans>
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center space-x-3">
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
              <LanguageSelector />
            </div>
            {user && (
              <>
                <span className="hidden sm:block text-sm font-medium text-gray-700 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
                  {user.name}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleLogout}
                >
                  <Trans>Logout</Trans>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

