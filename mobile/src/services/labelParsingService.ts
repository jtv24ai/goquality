import api from './api';

export interface ParsedLabelData {
  supplierGrower?: string;
  purchaseOrder?: string;
  loadNumbers?: string[];
  palletId?: string;
  lotNumber?: string;
  [key: string]: any;
}

export interface LabelScanResult {
  barcode?: string;
  extractedText?: string;
  parsedData: ParsedLabelData;
  confidence: number;
  source: string;
}

/**
 * Scan label via barcode or image
 */
export async function scanLabel(
  barcode?: string,
  imageBase64?: string
): Promise<LabelScanResult> {
  try {
    const formData = new FormData();
    
    if (barcode) {
      formData.append('barcode', barcode);
    }

    if (imageBase64) {
      // Convert base64 to blob for FormData
      const blob = {
        uri: `data:image/jpeg;base64,${imageBase64}`,
        type: 'image/jpeg',
        name: 'label.jpg',
      } as any;
      formData.append('image', blob);
    }

    const response = await api.post('/label-scan', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data.data;
  } catch (error) {
    console.error('Error scanning label:', error);
    throw error;
  }
}

