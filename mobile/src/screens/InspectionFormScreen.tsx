import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import api from '../services/api';

interface InspectionPlan {
  id: string;
  name: string;
  fields: Array<{
    id: string;
    spec: {
      name: string;
      type: string;
      listValues?: string[];
    };
    required: boolean;
    lookupType?: string;
  }>;
}

function InspectionFormScreen({route, navigation}: any): React.JSX.Element {
  const {labelData, inspectionPlanId, inspectionId} = route.params || {};
  const [plan, setPlan] = useState<InspectionPlan | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadInspectionPlan();
    if (labelData) {
      // Pre-populate form with label data
      const initialData: Record<string, any> = {};
      if (labelData.supplierGrower) {
        // Find field that matches supplier/grower
        // This would need to match based on field name or lookup type
      }
      if (labelData.purchaseOrder) {
        // Map to PO field
      }
      if (labelData.palletId) {
        // Map to Pallet ID field
      }
      setFormData(initialData);
    }
  }, []);

  const loadInspectionPlan = async () => {
    try {
      setLoading(true);
      const planId = inspectionPlanId || (await loadInspection(inspectionId))?.planId;
      if (planId) {
        const response = await api.get(`/inspection-plans/${planId}`);
        setPlan(response.data.data);
      }
    } catch (error) {
      console.error('Error loading inspection plan:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadInspection = async (id: string) => {
    try {
      const response = await api.get(`/inspections/${id}`);
      return response.data.data;
    } catch (error) {
      console.error('Error loading inspection:', error);
      return null;
    }
  };

  const handleFieldChange = (fieldId: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [fieldId]: value,
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const values = Object.entries(formData).map(([fieldId, value]) => ({
        fieldId,
        value,
      }));

      if (inspectionId) {
        // Update existing
        await api.put(`/inspections/${inspectionId}`, {values});
      } else {
        // Create new
        await api.post('/inspections', {
          planId: plan?.id,
          inspectorIds: [], // Get from auth
          values,
        });
      }

      navigation.goBack();
    } catch (error) {
      console.error('Error saving inspection:', error);
    } finally {
      setSaving(false);
    }
  };

  const renderField = (field: InspectionPlan['fields'][0]) => {
    const value = formData[field.id];
    const spec = field.spec;

    switch (spec.type) {
      case 'Text':
        return (
          <TextInput
            style={styles.input}
            value={value || ''}
            onChangeText={text => handleFieldChange(field.id, text)}
            placeholder={spec.name}
          />
        );
      case 'Integer':
      case 'Decimal':
        return (
          <TextInput
            style={styles.input}
            value={value?.toString() || ''}
            onChangeText={text => handleFieldChange(field.id, parseFloat(text) || 0)}
            keyboardType="numeric"
            placeholder={spec.name}
          />
        );
      case 'Boolean':
        return (
          <TouchableOpacity
            style={[styles.checkbox, value && styles.checkboxChecked]}
            onPress={() => handleFieldChange(field.id, !value)}>
            <Text>{spec.name}</Text>
          </TouchableOpacity>
        );
      case 'List':
        return (
          <View>
            <Text style={styles.label}>{spec.name}</Text>
            {spec.listValues?.map(option => (
              <TouchableOpacity
                key={option}
                style={[styles.option, value === option && styles.optionSelected]}
                onPress={() => handleFieldChange(field.id, option)}>
                <Text>{option}</Text>
              </TouchableOpacity>
            ))}
          </View>
        );
      default:
        return (
          <TextInput
            style={styles.input}
            value={value || ''}
            onChangeText={text => handleFieldChange(field.id, text)}
            placeholder={spec.name}
          />
        );
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!plan) {
    return (
      <View style={styles.container}>
        <Text>Inspection plan not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>{plan.name}</Text>

      {plan.fields.map(field => (
        <View key={field.id} style={styles.field}>
          <Text style={styles.label}>
            {field.spec.name}
            {field.required && <Text style={styles.required}> *</Text>}
          </Text>
          {renderField(field)}
        </View>
      ))}

      <TouchableOpacity
        style={[styles.saveButton, saving && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={saving}>
        <Text style={styles.saveButtonText}>
          {saving ? 'Saving...' : 'Save Inspection'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  required: {
    color: 'red',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  checkbox: {
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderRadius: 4,
    padding: 12,
  },
  checkboxChecked: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  option: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  optionSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 32,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default InspectionFormScreen;

