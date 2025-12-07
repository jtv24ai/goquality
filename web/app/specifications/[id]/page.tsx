'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import CommoditySelector from '@/components/CommoditySelector';
import SpecificationDefectSelector from '@/components/SpecificationDefectSelector';
import PACASpecsPreview from '@/components/PACASpecsPreview';
import {
  getCommoditySpecificationById,
  createCommoditySpecification,
  updateCommoditySpecification,
  copySpecificationToControlPoints,
  type CommoditySpecification,
  type CreateSpecificationData,
} from '@/lib/commoditySpecifications';
import { populateUSDADefects } from '@/lib/usdaDefects';
import { buildCommodityProfile } from '@/lib/agents';

const CONTROL_POINTS = ['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping'] as const;

export default function SpecificationDetailPage() {
  const router = useRouter();
  const params = useParams();
  const isNew = params.id === 'new';
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [currentUnitId, setCurrentUnitId] = useState<string | null>(null);
  
  // Form state
  const [commodity, setCommodity] = useState('');
  const [usGradeStandard, setUsGradeStandard] = useState('');
  const [optimumTransitTemp, setOptimumTransitTemp] = useState<number | undefined>();
  const [tempMin, setTempMin] = useState<number | undefined>();
  const [tempMax, setTempMax] = useState<number | undefined>();
  const [tempRange, setTempRange] = useState<string>('');
  const [totalDefectsAllowed, setTotalDefectsAllowed] = useState<number | undefined>();
  const [seriousDefectsAllowed, setSeriousDefectsAllowed] = useState<number | undefined>();
  const [decayAllowed, setDecayAllowed] = useState<number | undefined>();
  const [otherSeriousDefectsAllowed, setOtherSeriousDefectsAllowed] = useState<number | undefined>();
  const [minorDefectsAllowed, setMinorDefectsAllowed] = useState<number | undefined>();
  const [typicalShelfLifeDays, setTypicalShelfLifeDays] = useState<number | undefined>();
  const [optimalShelfLifeDays, setOptimalShelfLifeDays] = useState<number | undefined>();
  const [shelfLifeFactors, setShelfLifeFactors] = useState<string[]>([]);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [loadingUSDA, setLoadingUSDA] = useState(false);
  const [defectOrganization, setDefectOrganization] = useState<{
    groups?: Array<{
      id: string;
      name: string;
      controlPoints: string[];
      defectOrganization: {
        serious: string[];
        nonSerious: string[];
      };
    }>;
    useSingleGroup?: boolean;
    singleGroupDefects?: {
      serious: string[];
      nonSerious: string[];
    };
    // Legacy format support
    serious?: string[];
    nonSerious?: string[];
  }>({ 
    useSingleGroup: true,
    groups: [],
    singleGroupDefects: { serious: [], nonSerious: [] }
  });
  const [populatingDefects, setPopulatingDefects] = useState(false);
  const [defectsPopulated, setDefectsPopulated] = useState(false);
  
  // Copy to control points
  const [showCopyDialog, setShowCopyDialog] = useState(false);
  const [selectedControlPoints, setSelectedControlPoints] = useState<string[]>([]);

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

    if (!isNew) {
      loadSpecification();
    } else {
      setLoading(false);
    }
  }, [params.id]);

  const loadSpecification = async () => {
    try {
      setLoading(true);
      const spec = await getCommoditySpecificationById(params.id as string);
      setCommodity(spec.commodity);
      setUsGradeStandard(spec.usGradeStandard || '');
      setOptimumTransitTemp(spec.optimumTransitTemp);
      setDescription(spec.description || '');
      
      // Load additional fields from metadata
      if (spec.metadata) {
        const meta = spec.metadata as any;
        
        if (meta.temperatureLimits) {
          setTempMin(meta.temperatureLimits.min);
          setTempMax(meta.temperatureLimits.max);
          setTempRange(meta.temperatureLimits.range || '');
        }
        
        if (meta.defectLimits) {
          setTotalDefectsAllowed(meta.defectLimits.totalDefectsAllowed);
          setSeriousDefectsAllowed(meta.defectLimits.seriousDefectsAllowed);
          setDecayAllowed(meta.defectLimits.decayAllowed);
          setOtherSeriousDefectsAllowed(meta.defectLimits.otherSeriousDefectsAllowed);
          setMinorDefectsAllowed(meta.defectLimits.minorDefectsAllowed);
        }
        
        if (meta.shelfLife) {
          setTypicalShelfLifeDays(meta.shelfLife.typicalDays);
          setOptimalShelfLifeDays(meta.shelfLife.optimalDays);
          setShelfLifeFactors(meta.shelfLife.factors || []);
        }
        
        if (meta.recommendations) {
          setRecommendations(meta.recommendations || []);
        }
        
        // Load defect organization from metadata
        if (meta.defectOrganization) {
          // Check if it's the new format or old format
          const org = meta.defectOrganization as any;
          if (org.useSingleGroup !== undefined || org.groups) {
            // New format
            setDefectOrganization(org);
          } else if (org.serious && org.nonSerious) {
            // Old format - convert to new format
            setDefectOrganization({
              useSingleGroup: true,
              groups: [],
              singleGroupDefects: {
                serious: org.serious,
                nonSerious: org.nonSerious,
              },
            });
          }
        } else if (spec.defectIds && spec.defectIds.length > 0) {
          // Convert old format to new format
          // We'll need to load defects to determine which are serious
          const defectsResponse = await api.get(`/usda-defects/commodity/${encodeURIComponent(spec.commodity)}`, {
            params: { unitId: spec.unitId },
          });
          const defects = defectsResponse.data.data || [];
          const serious: string[] = [];
          const nonSerious: string[] = [];
          
          spec.defectIds.forEach((id: string) => {
            const defect = defects.find((d: any) => d.id === id);
            if (defect) {
              const isDecay = defect.name.toLowerCase().includes('decay') || 
                             (defect.group && defect.group.toLowerCase().includes('decay'));
              if (defect.severity === 'serious' || isDecay) {
                serious.push(id);
              } else {
                nonSerious.push(id);
              }
            }
          });
          
          setDefectOrganization({ 
            useSingleGroup: true,
            groups: [],
            singleGroupDefects: { serious, nonSerious }
          });
        }
      }
      setCurrentUnitId(spec.unitId);
      setDefectsPopulated(true);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load specification');
    } finally {
      setLoading(false);
    }
  };

  const handleCommodityChange = async (newCommodity: string) => {
    setCommodity(newCommodity);
    setDefectsPopulated(false);
    setDefectOrganization({ 
      useSingleGroup: true,
      groups: [],
      singleGroupDefects: { serious: [], nonSerious: [] }
    });
    
    if (newCommodity && newCommodity.trim() !== '' && currentUnitId) {
      try {
        setLoadingUSDA(true);
        setPopulatingDefects(true);
        
        // Step 1: Call USDA Inspector Agent to get all commodity profile data
        try {
          // Use a default shipment date (today) for getting baseline data
          const profile = await buildCommodityProfile(
            newCommodity,
            new Date(), // shipmentDate
            new Date(), // currentDate
            undefined, // currentTemperature
            currentUnitId, // unitId
            true // includeDefects
          );
          
          // Auto-populate all fields from USDA Agent
          if (profile.usGradeStandard) {
            setUsGradeStandard(profile.usGradeStandard);
          }
          
          if (profile.temperatureLimits) {
            if (profile.temperatureLimits.optimum) {
              setOptimumTransitTemp(profile.temperatureLimits.optimum);
            }
            if (profile.temperatureLimits.min !== undefined) {
              setTempMin(profile.temperatureLimits.min);
            }
            if (profile.temperatureLimits.max !== undefined) {
              setTempMax(profile.temperatureLimits.max);
            }
            if (profile.temperatureLimits.range) {
              setTempRange(profile.temperatureLimits.range);
            }
          }
          
          if (profile.defectLimits) {
            if (profile.defectLimits.totalDefectsAllowed !== undefined) {
              setTotalDefectsAllowed(profile.defectLimits.totalDefectsAllowed);
            }
            if (profile.defectLimits.seriousDefectsAllowed !== undefined) {
              setSeriousDefectsAllowed(profile.defectLimits.seriousDefectsAllowed);
            }
            if (profile.defectLimits.decayAllowed !== undefined) {
              setDecayAllowed(profile.defectLimits.decayAllowed);
            }
            if (profile.defectLimits.otherSeriousDefectsAllowed !== undefined) {
              setOtherSeriousDefectsAllowed(profile.defectLimits.otherSeriousDefectsAllowed);
            }
            if (profile.defectLimits.minorDefectsAllowed !== undefined) {
              setMinorDefectsAllowed(profile.defectLimits.minorDefectsAllowed);
            }
          }
          
          if (profile.estimatedShelfLife) {
            if (profile.estimatedShelfLife.typicalDays !== undefined) {
              setTypicalShelfLifeDays(profile.estimatedShelfLife.typicalDays);
            }
            if (profile.estimatedShelfLife.optimalConditionsDays !== undefined) {
              setOptimalShelfLifeDays(profile.estimatedShelfLife.optimalConditionsDays);
            }
            if (profile.estimatedShelfLife.factors) {
              setShelfLifeFactors(profile.estimatedShelfLife.factors);
            }
          }
          
          if (profile.recommendations) {
            setRecommendations(profile.recommendations);
          }
          
          // Organize defects from profile
          if (profile.defects && profile.defects.length > 0) {
            const serious: string[] = [];
            const nonSerious: string[] = [];
            
            profile.defects.forEach((d: any) => {
              const isDecay = d.name.toLowerCase().includes('decay') || 
                             (d.group && d.group.toLowerCase().includes('decay'));
              if (d.severity === 'serious' || isDecay) {
                serious.push(d.id);
              } else {
                nonSerious.push(d.id);
              }
            });
            
            setDefectOrganization({ serious, nonSerious });
            setDefectsPopulated(true);
          }
        } catch (usdaError: any) {
          console.error('Error calling USDA Inspector Agent:', usdaError);
          // Fallback to just populating defects
        }
        
        // Step 2: Also populate USDA defects (in case agent didn't return them)
        try {
          const result = await populateUSDADefects(newCommodity, currentUnitId);
          console.log(`✅ Populated ${result.defectsCreated} USDA defects`);
          
          // Check if defects exist
          const defectsResponse = await api.get(`/usda-defects/commodity/${encodeURIComponent(newCommodity)}`, {
            params: { unitId: currentUnitId },
          });
          const existingDefects = defectsResponse.data.data || [];
          
          // Check current organization state
          const currentOrg = defectOrganization.useSingleGroup 
            ? defectOrganization.singleGroupDefects 
            : (defectOrganization.groups && defectOrganization.groups.length > 0 
              ? defectOrganization.groups[0].defectOrganization 
              : { serious: [], nonSerious: [] });
          
          if (existingDefects.length > 0 && (!currentOrg || (currentOrg.serious.length === 0 && currentOrg.nonSerious.length === 0))) {
            setDefectsPopulated(true);
            // Auto-organize defects by severity
            const serious: string[] = [];
            const nonSerious: string[] = [];
            
            existingDefects.forEach((d: any) => {
              const isDecay = d.name.toLowerCase().includes('decay') || 
                             (d.group && d.group.toLowerCase().includes('decay'));
              if (d.severity === 'serious' || isDecay) {
                serious.push(d.id);
              } else {
                nonSerious.push(d.id);
              }
            });
            
            // Only update if organization is empty
            if (defectOrganization.useSingleGroup === true && defectOrganization.singleGroupDefects) {
              if (defectOrganization.singleGroupDefects.serious.length === 0 && defectOrganization.singleGroupDefects.nonSerious.length === 0) {
                setDefectOrganization({ 
                  useSingleGroup: true,
                  groups: [],
                  singleGroupDefects: { serious, nonSerious }
                });
              }
            } else if (defectOrganization.useSingleGroup === false && defectOrganization.groups) {
              // Check if all groups are empty
              const allGroupsEmpty = defectOrganization.groups.every(g => 
                g.defectOrganization.serious.length === 0 && g.defectOrganization.nonSerious.length === 0
              );
              if (allGroupsEmpty && defectOrganization.groups.length > 0) {
                // Populate first group
                const updatedGroups = [...defectOrganization.groups];
                updatedGroups[0].defectOrganization = { serious, nonSerious };
                setDefectOrganization({
                  useSingleGroup: false,
                  groups: updatedGroups,
                });
              }
            } else {
              // Initialize with single group
              setDefectOrganization({ 
                useSingleGroup: true,
                groups: [],
                singleGroupDefects: { serious, nonSerious }
              });
            }
          }
        } catch (defectError: any) {
          console.error('Error populating defects:', defectError);
        }
      } catch (err: any) {
        console.error('Error processing commodity:', err);
      } finally {
        setPopulatingDefects(false);
        setLoadingUSDA(false);
      }
    }
  };

  const handleSave = async () => {
    if (!commodity.trim()) {
      setError('Commodity is required');
      return;
    }
    if (!currentUnitId) {
      setError('Unit is required');
      return;
    }

    // Validate that control point groups are defined
    if (defectOrganization.useSingleGroup === false) {
      if (!defectOrganization.groups || defectOrganization.groups.length === 0) {
        setError('Please define at least one control point group');
        return;
      }
      // Validate that each group has at least one control point
      for (const group of defectOrganization.groups) {
        if (!group.controlPoints || group.controlPoints.length === 0) {
          setError(`Group "${group.name}" must have at least one control point selected`);
          return;
        }
      }
    }

    setError('');
    setSaving(true);

    try {
      // Determine controlPoint for database (use first control point from first group, or default to 'Receiving')
      let dbControlPoint: string = 'Receiving'; // Default fallback
      if (defectOrganization.useSingleGroup === false && defectOrganization.groups && defectOrganization.groups.length > 0) {
        // Use first control point from first group
        const firstGroup = defectOrganization.groups[0];
        if (firstGroup.controlPoints && firstGroup.controlPoints.length > 0) {
          dbControlPoint = firstGroup.controlPoints[0];
        }
      } else if (defectOrganization.useSingleGroup === true) {
        // For single group mode, use 'Receiving' as default (applies to all)
        dbControlPoint = 'Receiving';
      }

      const data: CreateSpecificationData = {
        commodity,
        controlPoint: dbControlPoint as any,
        unitId: currentUnitId,
        usGradeStandard: usGradeStandard || undefined,
        optimumTransitTemp,
        description: description || undefined,
        defectIds: (() => {
          if (defectOrganization.useSingleGroup && defectOrganization.singleGroupDefects) {
            return [...defectOrganization.singleGroupDefects.serious, ...defectOrganization.singleGroupDefects.nonSerious];
          } else if (defectOrganization.groups) {
            // Flatten all defects from all groups
            const allDefectIds: string[] = [];
            defectOrganization.groups.forEach(group => {
              allDefectIds.push(...group.defectOrganization.serious, ...group.defectOrganization.nonSerious);
            });
            return [...new Set(allDefectIds)]; // Remove duplicates
          } else {
            // Legacy format
            return [...(defectOrganization.serious || []), ...(defectOrganization.nonSerious || [])];
          }
        })(),
        metadata: {
          defectOrganization: defectOrganization,
          temperatureLimits: {
            min: tempMin,
            max: tempMax,
            range: tempRange || undefined,
          },
          defectLimits: {
            totalDefectsAllowed,
            seriousDefectsAllowed,
            decayAllowed,
            otherSeriousDefectsAllowed,
            minorDefectsAllowed,
          },
          shelfLife: {
            typicalDays: typicalShelfLifeDays,
            optimalDays: optimalShelfLifeDays,
            factors: shelfLifeFactors,
          },
          recommendations: recommendations,
        },
      };

      if (isNew) {
        await createCommoditySpecification(data);
      } else {
        await updateCommoditySpecification(params.id as string, data);
      }

      router.push('/specifications');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save specification');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyToControlPoints = async () => {
    if (selectedControlPoints.length === 0) {
      alert('Please select at least one control point');
      return;
    }

    try {
      setSaving(true);
      await copySpecificationToControlPoints(params.id as string, selectedControlPoints);
      alert(`Successfully copied to ${selectedControlPoints.length} control point(s)`);
      setShowCopyDialog(false);
      setSelectedControlPoints([]);
      router.push('/specifications');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to copy specification');
    } finally {
      setSaving(false);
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
      <main style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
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
          <h1>
            {isNew ? <Trans>Create Specification</Trans> : <Trans>Edit Specification</Trans>}
          </h1>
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
          {/* Left side - Form */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              marginBottom: '1.5rem',
            }}>
              <h2 style={{ marginBottom: '1rem' }}><Trans>Specification Details</Trans></h2>
              
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  <Trans>Commodity</Trans> *
                </label>
                <CommoditySelector
                  value={commodity}
                  onChange={handleCommodityChange}
                  unitId={currentUnitId || undefined}
                />
                {loadingUSDA && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Loading USDA data from Inspector Agent...</Trans>
                  </div>
                )}
                {populatingDefects && !loadingUSDA && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                    <Trans>Loading USDA defects...</Trans>
                  </div>
                )}
                {defectsPopulated && !populatingDefects && !loadingUSDA && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#228B22' }}>
                    ✓ <Trans>All USDA data loaded and fields auto-populated</Trans>
                  </div>
                )}
                {commodity && commodity.trim() !== '' && (
                  <div style={{ marginTop: '1rem' }}>
                    <PACASpecsPreview commodity={commodity} />
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  <Trans>US Grade Standard</Trans>
                </label>
                <input
                  type="text"
                  value={usGradeStandard}
                  onChange={(e) => setUsGradeStandard(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                  }}
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  <Trans>Optimum Transit Temperature (°F)</Trans>
                </label>
                <input
                  type="number"
                  value={optimumTransitTemp || ''}
                  onChange={(e) => setOptimumTransitTemp(e.target.value ? parseFloat(e.target.value) : undefined)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                    <Trans>Min Temp (°F)</Trans>
                  </label>
                  <input
                    type="number"
                    value={tempMin || ''}
                    onChange={(e) => setTempMin(e.target.value ? parseFloat(e.target.value) : undefined)}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '1rem',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', fontSize: '0.875rem' }}>
                    <Trans>Max Temp (°F)</Trans>
                  </label>
                  <input
                    type="number"
                    value={tempMax || ''}
                    onChange={(e) => setTempMax(e.target.value ? parseFloat(e.target.value) : undefined)}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '1rem',
                    }}
                  />
                </div>
              </div>


              {/* Defect Limits */}
              <div style={{ 
                marginBottom: '1rem', 
                padding: '1rem', 
                backgroundColor: '#f5f5f5', 
                borderRadius: '4px',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ marginBottom: '0.75rem', fontSize: '0.95rem', fontWeight: '600' }}>
                  <Trans>Defect Limits (%)</Trans>
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Total Defects</Trans>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={totalDefectsAllowed || ''}
                      onChange={(e) => setTotalDefectsAllowed(e.target.value ? parseFloat(e.target.value) : undefined)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Serious Defects</Trans>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={seriousDefectsAllowed || ''}
                      onChange={(e) => setSeriousDefectsAllowed(e.target.value ? parseFloat(e.target.value) : undefined)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Decay</Trans>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={decayAllowed || ''}
                      onChange={(e) => setDecayAllowed(e.target.value ? parseFloat(e.target.value) : undefined)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Other Serious</Trans>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={otherSeriousDefectsAllowed || ''}
                      onChange={(e) => setOtherSeriousDefectsAllowed(e.target.value ? parseFloat(e.target.value) : undefined)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Minor Defects</Trans>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={minorDefectsAllowed || ''}
                      onChange={(e) => setMinorDefectsAllowed(e.target.value ? parseFloat(e.target.value) : undefined)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Shelf Life */}
              <div style={{ 
                marginBottom: '1rem', 
                padding: '1rem', 
                backgroundColor: '#f5f5f5', 
                borderRadius: '4px',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ marginBottom: '0.75rem', fontSize: '0.95rem', fontWeight: '600' }}>
                  <Trans>Shelf Life Estimates (Days)</Trans>
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Typical</Trans>
                    </label>
                    <input
                      type="number"
                      value={typicalShelfLifeDays || ''}
                      onChange={(e) => setTypicalShelfLifeDays(e.target.value ? parseInt(e.target.value) : undefined)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Optimal Conditions</Trans>
                    </label>
                    <input
                      type="number"
                      value={optimalShelfLifeDays || ''}
                      onChange={(e) => setOptimalShelfLifeDays(e.target.value ? parseInt(e.target.value) : undefined)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #ddd',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                      }}
                    />
                  </div>
                </div>
                {shelfLifeFactors.length > 0 && (
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                      <Trans>Key Factors</Trans>
                    </label>
                    <div style={{ fontSize: '0.875rem', color: '#666' }}>
                      {shelfLifeFactors.map((factor, idx) => (
                        <div key={idx} style={{ marginBottom: '0.25rem' }}>• {factor}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Recommendations */}
              {recommendations.length > 0 && (
                <div style={{ 
                  marginBottom: '1rem', 
                  padding: '1rem', 
                  backgroundColor: '#e8f5e9', 
                  borderRadius: '4px',
                  border: '1px solid #c8e6c9'
                }}>
                  <h3 style={{ marginBottom: '0.75rem', fontSize: '0.95rem', fontWeight: '600', color: '#2e7d32' }}>
                    <Trans>USDA Recommendations</Trans>
                  </h3>
                  <div style={{ fontSize: '0.875rem', color: '#1b5e20' }}>
                    {recommendations.map((rec, idx) => (
                      <div key={idx} style={{ marginBottom: '0.5rem' }}>• {rec}</div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  <Trans>Description</Trans>
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '1rem',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            </div>

          </div>

          {/* Right side - Defects and Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Defect Selector with Organization */}
            {commodity && commodity.trim() !== '' && currentUnitId && defectsPopulated && !populatingDefects && (
              <div style={{
                backgroundColor: '#fff',
                borderRadius: '8px',
                padding: '1.5rem',
                border: '1px solid #e0e0e0',
              }}>
                <h2 style={{ marginBottom: '1rem' }}>
                  <Trans>Organize Defects by Section</Trans>
                </h2>
                <p style={{ 
                  fontSize: '0.875rem', 
                  color: '#666', 
                  marginBottom: '1rem',
                  fontStyle: 'italic'
                }}>
                  <Trans>Drag defects to reorder within sections or move between sections. Decay defects are always serious and cannot be moved to non-serious.</Trans>
                </p>
                <SpecificationDefectSelector
                  commodity={commodity}
                  unitId={currentUnitId}
                  defectOrganization={defectOrganization}
                  onOrganizationChange={setDefectOrganization}
                />
              </div>
            )}

            {/* Actions Sidebar */}
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              position: 'sticky',
              top: '2rem',
            }}>
              <h2 style={{ marginBottom: '1rem' }}><Trans>Actions</Trans></h2>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {!isNew && (
                  <button
                    onClick={() => setShowCopyDialog(true)}
                    style={{
                      padding: '0.75rem 1.5rem',
                      backgroundColor: '#007AFF',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    <Trans>Copy to Other Control Points</Trans>
                  </button>
                )}

                <button
                  onClick={() => router.back()}
                  style={{
                    padding: '0.75rem 1.5rem',
                    backgroundColor: '#f5f5f5',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  <Trans>Cancel</Trans>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Save Button at Bottom */}
        <div style={{
          marginTop: '2rem',
          padding: '1.5rem',
          backgroundColor: '#fff',
          borderRadius: '8px',
          border: '1px solid #e0e0e0',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '1rem',
        }}>
          <button
            onClick={() => router.back()}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#f5f5f5',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            <Trans>Cancel</Trans>
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: '#228B22',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.6 : 1,
              fontWeight: '600',
            }}
          >
            {saving ? <Trans>Saving...</Trans> : <Trans>Save Specification</Trans>}
          </button>
        </div>

        {/* Copy Dialog */}
        {showCopyDialog && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}>
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '2rem',
              maxWidth: '500px',
              width: '90%',
            }}>
              <h2 style={{ marginBottom: '1rem' }}><Trans>Copy to Control Points</Trans></h2>
              <p style={{ marginBottom: '1.5rem', color: '#666' }}>
                <Trans>Select control points to copy this specification to:</Trans>
              </p>
              
              <div style={{ marginBottom: '1.5rem' }}>
                {CONTROL_POINTS.map(cp => (
                  <label key={cp} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <input
                      type="checkbox"
                      checked={selectedControlPoints.includes(cp)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedControlPoints([...selectedControlPoints, cp]);
                        } else {
                          setSelectedControlPoints(selectedControlPoints.filter(c => c !== cp));
                        }
                      }}
                    />
                    <span><Trans>{cp}</Trans></span>
                  </label>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => {
                    setShowCopyDialog(false);
                    setSelectedControlPoints([]);
                  }}
                  style={{
                    padding: '0.75rem 1.5rem',
                    backgroundColor: '#f5f5f5',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  <Trans>Cancel</Trans>
                </button>
                <button
                  onClick={handleCopyToControlPoints}
                  disabled={selectedControlPoints.length === 0 || saving}
                  style={{
                    padding: '0.75rem 1.5rem',
                    backgroundColor: '#228B22',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: selectedControlPoints.length === 0 || saving ? 'not-allowed' : 'pointer',
                    opacity: selectedControlPoints.length === 0 || saving ? 0.6 : 1,
                  }}
                >
                  <Trans>Copy</Trans>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

