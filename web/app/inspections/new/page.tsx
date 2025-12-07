'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import Navigation from '@/components/Navigation';
import Trans from '@/components/Trans';
import { mapLabelToInspection, type MappedInspectionData } from '@/lib/agents';

interface InspectionPlan {
  id: string;
  name: string;
  commodity?: string;
  controlPoint?: string;
  fields: Array<{
    id: string;
    spec: {
      id: string;
      name: string;
      type: string;
      description?: string;
    };
    required: boolean;
    order: number;
  }>;
}

interface FieldValue {
  fieldId: string;
  value: string | number | boolean | null;
}

export default function NewInspectionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [plans, setPlans] = useState<InspectionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [selectedPlan, setSelectedPlan] = useState<InspectionPlan | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, FieldValue>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [mappedData, setMappedData] = useState<MappedInspectionData | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      router.push('/login');
      return;
    }

    // Get user info
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      setCurrentUser(user);
    }

    loadPlans();

    // Check if planId is provided in query params
    const planId = searchParams.get('planId');
    if (planId) {
      setSelectedPlanId(planId);
    }
  }, [searchParams]);

  useEffect(() => {
    if (selectedPlanId) {
      const plan = plans.find(p => p.id === selectedPlanId);
      if (plan) {
        setSelectedPlan(plan);
        // Initialize field values
        const initialValues: Record<string, FieldValue> = {};
        plan.fields.forEach(field => {
          initialValues[field.id] = {
            fieldId: field.id,
            value: null,
          };
        });
        setFieldValues(initialValues);
      }
    } else {
      setSelectedPlan(null);
      setFieldValues({});
    }
  }, [selectedPlanId, plans]);

  const loadPlans = async () => {
    try {
      setLoading(true);
      const response = await api.get('/inspection-plans');
      setPlans(response.data.data || []);
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to load inspection plans');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedPlanId) {
      return;
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file');
      return;
    }

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      setError('Image file size must be less than 10MB');
      return;
    }

    setUploading(true);
    setError('');

    try {
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadedImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);

      // Call OCR agent
      const mapped = await mapLabelToInspection(selectedPlanId, file);
      setMappedData(mapped);

      // Auto-populate fields
      const updatedValues = { ...fieldValues };
      mapped.fieldMappings.forEach(mapping => {
        const field = selectedPlan?.fields.find(f => f.spec.name === mapping.fieldName);
        if (field) {
          updatedValues[field.id] = {
            fieldId: field.id,
            value: mapping.value,
          };
        }
      });
      setFieldValues(updatedValues);
    } catch (error: any) {
      console.error('Error processing image:', error);
      setError(error.response?.data?.error || 'Failed to process image. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleFieldChange = (fieldId: string, value: string | number | boolean | null) => {
    setFieldValues({
      ...fieldValues,
      [fieldId]: {
        fieldId,
        value,
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedPlanId) {
      setError('Please select an inspection plan');
      return;
    }

    // Validate required fields
    const missingFields: string[] = [];
    selectedPlan?.fields.forEach(field => {
      if (field.required) {
        const value = fieldValues[field.id];
        if (!value || value.value === null || value.value === '') {
          missingFields.push(field.spec.name);
        }
      }
    });

    if (missingFields.length > 0) {
      setError(`Please fill in required fields: ${missingFields.join(', ')}`);
      return;
    }

    setSaving(true);
    setError('');

    try {
      // Get current user as inspector
      const inspectorIds = currentUser ? [currentUser.id] : [];

      const values = Object.values(fieldValues).map(fv => ({
        fieldId: fv.fieldId,
        value: fv.value,
      }));

      const response = await api.post('/inspections', {
        planId: selectedPlanId,
        inspectorIds,
        values,
      });

      if (response.data.success) {
        router.push(`/inspections/${response.data.data.id}`);
      } else {
        throw new Error(response.data.error || 'Failed to create inspection');
      }
    } catch (error: any) {
      console.error('Error creating inspection:', error);
      setError(error.response?.data?.error || 'Failed to create inspection');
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
          <h1><Trans>Create New Inspection</Trans></h1>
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

        <form onSubmit={handleSubmit}>
          <div style={{
            backgroundColor: '#fff',
            borderRadius: '8px',
            padding: '1.5rem',
            border: '1px solid #e0e0e0',
            marginBottom: '1.5rem',
          }}>
            <h2 style={{ marginBottom: '1rem' }}><Trans>Inspection Plan</Trans></h2>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                <Trans>Select Inspection Plan</Trans> *
              </label>
              <select
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '1rem',
                }}
              >
                <option value=""><Trans>Select a plan...</Trans></option>
                {plans.map(plan => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} {plan.commodity && `(${plan.commodity})`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Photo Upload Section */}
          {selectedPlanId && (
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              marginBottom: '1.5rem',
            }}>
              <h2 style={{ marginBottom: '1rem' }}>
                <Trans>Scan Pallet Tag or Carton Label</Trans>
              </h2>
              <p style={{ marginBottom: '1rem', fontSize: '0.875rem', color: '#666' }}>
                <Trans>Upload a photo of the pallet tag or carton label to automatically extract PO information and populate inspection fields.</Trans>
              </p>

              <div style={{
                border: '2px dashed #ddd',
                borderRadius: '8px',
                padding: '2rem',
                textAlign: 'center',
                backgroundColor: '#fafafa',
                marginBottom: '1rem',
              }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{ display: 'none' }}
                />
                {uploadedImage ? (
                  <div>
                    <img
                      src={uploadedImage}
                      alt="Uploaded label"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '300px',
                        borderRadius: '4px',
                        marginBottom: '1rem',
                      }}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                      <button
                        type="button"
                        onClick={() => {
                          fileInputRef.current?.click();
                        }}
                        style={{
                          padding: '0.5rem 1rem',
                          backgroundColor: '#fff',
                          color: '#228B22',
                          border: '1px solid #228B22',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '0.875rem',
                        }}
                      >
                        <Trans>Change Image</Trans>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedImage(null);
                          setMappedData(null);
                          fileInputRef.current!.value = '';
                        }}
                        style={{
                          padding: '0.5rem 1rem',
                          backgroundColor: '#fff',
                          color: '#d32f2f',
                          border: '1px solid #d32f2f',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '0.875rem',
                        }}
                      >
                        <Trans>Remove</Trans>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📷</div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      style={{
                        padding: '0.75rem 1.5rem',
                        backgroundColor: uploading ? '#ccc' : '#228B22',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: uploading ? 'not-allowed' : 'pointer',
                        fontSize: '1rem',
                        fontWeight: '500',
                      }}
                    >
                      {uploading ? <Trans>Processing...</Trans> : <Trans>Upload Photo</Trans>}
                    </button>
                    <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                      <Trans>Click to select an image file</Trans>
                    </p>
                  </div>
                )}
              </div>

              {/* Show extracted data */}
              {mappedData && (
                <div style={{
                  padding: '1rem',
                  backgroundColor: '#e8f5e9',
                  borderRadius: '4px',
                  border: '1px solid #c8e6c9',
                  marginTop: '1rem',
                }}>
                  <h3 style={{ marginBottom: '0.5rem', fontSize: '0.95rem', fontWeight: '600', color: '#2e7d32' }}>
                    <Trans>Extracted Information</Trans> (Confidence: {Math.round(mappedData.confidence * 100)}%)
                  </h3>
                  <div style={{ fontSize: '0.875rem', color: '#1b5e20' }}>
                    {mappedData.metadata.commodity && (
                      <div><strong><Trans>Commodity</Trans>:</strong> {mappedData.metadata.commodity}</div>
                    )}
                    {mappedData.metadata.size && (
                      <div><strong><Trans>Size</Trans>:</strong> {mappedData.metadata.size}</div>
                    )}
                    {mappedData.metadata.purchaseOrder && (
                      <div><strong><Trans>Purchase Order</Trans>:</strong> {mappedData.metadata.purchaseOrder}</div>
                    )}
                    {mappedData.metadata.lot && (
                      <div><strong><Trans>Lot</Trans>:</strong> {mappedData.metadata.lot}</div>
                    )}
                    {mappedData.metadata.receiptDate && (
                      <div><strong><Trans>Receipt Date</Trans>:</strong> {mappedData.metadata.receiptDate}</div>
                    )}
                    {mappedData.metadata.productId && (
                      <div><strong><Trans>Product ID</Trans>:</strong> {mappedData.metadata.productId}</div>
                    )}
                    {mappedData.metadata.productDescription && (
                      <div><strong><Trans>Product Description</Trans>:</strong> {mappedData.metadata.productDescription}</div>
                    )}
                    {mappedData.metadata.qty && (
                      <div><strong><Trans>Quantity</Trans>:</strong> {mappedData.metadata.qty}</div>
                    )}
                    {mappedData.metadata.grower && (
                      <div><strong><Trans>Grower</Trans>:</strong> {mappedData.metadata.grower}</div>
                    )}
                    {mappedData.metadata.palletId && (
                      <div><strong><Trans>Pallet ID</Trans>:</strong> {mappedData.metadata.palletId}</div>
                    )}
                    {mappedData.metadata.loadNumbers && mappedData.metadata.loadNumbers.length > 0 && (
                      <div><strong><Trans>Load Numbers</Trans>:</strong> {mappedData.metadata.loadNumbers.join(', ')}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inspection Fields */}
          {selectedPlan && (
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              border: '1px solid #e0e0e0',
              marginBottom: '1.5rem',
            }}>
              <h2 style={{ marginBottom: '1rem' }}><Trans>Inspection Fields</Trans></h2>
              
              {selectedPlan.fields
                .sort((a, b) => a.order - b.order)
                .map(field => {
                  const fieldValue = fieldValues[field.id]?.value ?? null;
                  const mapping = mappedData?.fieldMappings.find(m => m.fieldName === field.spec.name);
                  
                  return (
                    <div key={field.id} style={{ marginBottom: '1.5rem' }}>
                      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                        {field.spec.name}
                        {field.required && <span style={{ color: 'red', marginLeft: '0.25rem' }}>*</span>}
                        {mapping && (
                          <span style={{
                            marginLeft: '0.5rem',
                            fontSize: '0.75rem',
                            padding: '0.125rem 0.375rem',
                            backgroundColor: mapping.confidence > 0.7 ? '#e8f5e9' : '#fff3cd',
                            color: mapping.confidence > 0.7 ? '#2e7d32' : '#856404',
                            borderRadius: '3px',
                          }}>
                            {mapping.confidence > 0.7 ? '✓' : '?'} {Math.round(mapping.confidence * 100)}%
                          </span>
                        )}
                      </label>
                      {field.spec.description && (
                        <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.25rem' }}>
                          {field.spec.description}
                        </div>
                      )}
                      
                      {field.spec.type === 'Text' && (
                        <input
                          type="text"
                          value={fieldValue as string || ''}
                          onChange={(e) => handleFieldChange(field.id, e.target.value || null)}
                          required={field.required}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                            fontSize: '1rem',
                          }}
                        />
                      )}
                      
                      {field.spec.type === 'Integer' && (
                        <input
                          type="number"
                          value={fieldValue as number || ''}
                          onChange={(e) => handleFieldChange(field.id, e.target.value ? parseInt(e.target.value) : null)}
                          required={field.required}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                            fontSize: '1rem',
                          }}
                        />
                      )}
                      
                      {field.spec.type === 'Decimal' && (
                        <input
                          type="number"
                          step="0.01"
                          value={fieldValue as number || ''}
                          onChange={(e) => handleFieldChange(field.id, e.target.value ? parseFloat(e.target.value) : null)}
                          required={field.required}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                            fontSize: '1rem',
                          }}
                        />
                      )}
                      
                      {field.spec.type === 'Date' && (
                        <input
                          type="date"
                          value={fieldValue as string || ''}
                          onChange={(e) => handleFieldChange(field.id, e.target.value || null)}
                          required={field.required}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                            fontSize: '1rem',
                          }}
                        />
                      )}
                      
                      {field.spec.type === 'Boolean' && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <input
                            type="checkbox"
                            checked={fieldValue as boolean || false}
                            onChange={(e) => handleFieldChange(field.id, e.target.checked)}
                            style={{ width: 'auto' }}
                          />
                          <span><Trans>Yes</Trans></span>
                        </label>
                      )}
                      
                      {field.spec.type === 'List' && (field.spec as any).listValues && (
                        <select
                          value={fieldValue as string || ''}
                          onChange={(e) => handleFieldChange(field.id, e.target.value || null)}
                          required={field.required}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                            fontSize: '1rem',
                          }}
                        >
                          <option value=""><Trans>Select...</Trans></option>
                          {((field.spec as any).listValues || []).map((value: string, idx: number) => (
                            <option key={idx} value={value}>{value}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
            </div>
          )}

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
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
              type="submit"
              disabled={saving || !selectedPlanId}
              style={{
                padding: '0.75rem 1.5rem',
                backgroundColor: saving || !selectedPlanId ? '#ccc' : '#228B22',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: saving || !selectedPlanId ? 'not-allowed' : 'pointer',
                fontWeight: '600',
              }}
            >
              {saving ? <Trans>Creating...</Trans> : <Trans>Create Inspection</Trans>}
            </button>
          </div>
        </form>
      </main>
    </>
  );
}

