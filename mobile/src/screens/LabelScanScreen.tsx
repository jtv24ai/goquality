import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {Camera, useCameraDevice} from 'react-native-vision-camera';
import {scanLabel} from '../services/labelParsingService';

function LabelScanScreen({navigation, route}: any): React.JSX.Element {
  const [scanning, setScanning] = useState(false);
  const [mode, setMode] = useState<'barcode' | 'image'>('barcode');
  const device = useCameraDevice('back');

  const handleBarcodeScanned = async (barcode: string) => {
    try {
      setScanning(true);
      const result = await scanLabel(barcode);
      
      navigation.navigate('InspectionForm', {
        labelData: result.parsedData,
        inspectionPlanId: route.params?.inspectionPlanId,
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to scan barcode');
    } finally {
      setScanning(false);
    }
  };

  const handleImageCapture = async (imageBase64: string) => {
    try {
      setScanning(true);
      const result = await scanLabel(undefined, imageBase64);
      
      navigation.navigate('InspectionForm', {
        labelData: result.parsedData,
        inspectionPlanId: route.params?.inspectionPlanId,
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to process label image');
    } finally {
      setScanning(false);
    }
  };

  if (!device) {
    return (
      <View style={styles.container}>
        <Text>Camera not available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scan Label</Text>
      <Text style={styles.subtitle}>
        Scan barcode or capture label image
      </Text>

      {/* Camera view would go here */}
      <View style={styles.cameraPlaceholder}>
        <Text>Camera View</Text>
        <Text style={styles.placeholderNote}>
          Implement camera with barcode scanner or image capture
        </Text>
      </View>

      <View style={styles.buttons}>
        <TouchableOpacity
          style={[styles.button, mode === 'barcode' && styles.buttonActive]}
          onPress={() => setMode('barcode')}>
          <Text style={styles.buttonText}>Barcode</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, mode === 'image' && styles.buttonActive]}
          onPress={() => setMode('image')}>
          <Text style={styles.buttonText}>Image</Text>
        </TouchableOpacity>
      </View>

      {scanning && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.loadingText}>Processing...</Text>
        </View>
      )}
    </View>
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
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 24,
  },
  cameraPlaceholder: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    marginBottom: 16,
  },
  placeholderNote: {
    color: '#fff',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    backgroundColor: '#e0e0e0',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonActive: {
    backgroundColor: '#007AFF',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 12,
    fontSize: 16,
  },
});

export default LabelScanScreen;

