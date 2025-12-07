# AI Agents Documentation

This document describes the three AI agents integrated into the GO Quality inspection system.

## Overview

Three specialized AI agents have been built to enhance the quality control inspection workflow:

1. **Mapper Agent** - Maps PO/load information from label images to inspection fields
2. **USDA Inspector Agent** - Builds commodity-specific profiles with PACA standards and shelf life estimates
3. **QC Agent** - Performs statistical sampling, counting, and anomaly detection

All agents use OpenAI's GPT-4 and GPT-4 Vision APIs directly (not Agent Builder) for optimal performance and cost efficiency.

---

## 1. Mapper Agent

### Purpose
Automatically extracts and maps purchase order, load numbers, supplier/grower information, and other label data from images to inspection form fields.

### API Endpoint
```
POST /api/agents/mapper
Content-Type: multipart/form-data
```

### Request
- `planId` (string, required) - Inspection plan ID
- `image` (File, required) - Label image file
- `barcode` (string, optional) - Barcode if available

### Response
```typescript
{
  success: true,
  data: {
    fieldMappings: [
      {
        fieldName: "Supplier",
        value: "ABC Farms",
        confidence: 0.9,
        source: "label" | "lookup" | "inferred"
      },
      // ... more mappings
    ],
    metadata: {
      supplierGrower: "ABC Farms",
      purchaseOrder: "PO-12345",
      loadNumbers: ["L001", "L002"],
      palletId: "PAL-789",
      lotNumber: "LOT-456"
    },
    confidence: 0.85
  }
}
```

### Usage Example (Frontend)
```typescript
import { mapLabelToInspection } from '@/lib/agents';

const handleLabelScan = async (imageFile: File, planId: string) => {
  try {
    const result = await mapLabelToInspection(planId, imageFile);
    
    // Auto-populate inspection form fields
    result.fieldMappings.forEach(mapping => {
      if (mapping.confidence > 0.7) {
        setFieldValue(mapping.fieldName, mapping.value);
      }
    });
  } catch (error) {
    console.error('Mapping failed:', error);
  }
};
```

### Features
- OCR text extraction from label images
- Intelligent field mapping using GPT-4
- Automatic lookup table matching for suppliers/growers
- Confidence scoring for each mapping
- Fallback keyword-based mapping if AI fails

---

## 2. USDA Inspector Agent

### Purpose
Builds comprehensive commodity profiles with PACA good delivery standards, defect limits, temperature limits, and estimated shelf life based on days since shipment.

### API Endpoint
```
POST /api/agents/usda-inspector
Content-Type: application/json
```

### Request
```json
{
  "commodity": "Broccoli",
  "shipmentDate": "2024-01-15T00:00:00Z",
  "currentDate": "2024-01-18T00:00:00Z", // optional, defaults to now
  "currentTemperature": 33.5 // optional, in Fahrenheit
}
```

### Response
```typescript
{
  success: true,
  data: {
    commodity: "Broccoli",
    deliveryDay: 4, // 1-5 based on days since shipment
    daysSinceShipment: 3,
    defectLimits: {
      totalDefectsAllowed: 14.0,
      seriousDefectsAllowed: 14.0,
      decayAllowed: 4.0,
      otherSeriousDefectsAllowed: 10.0,
      minorDefectsAllowed: 0.0
    },
    temperatureLimits: {
      optimum: 32.0,
      range: null,
      min: 30.0,
      max: 34.0
    },
    usGradeStandard: "10-2",
    estimatedShelfLife: {
      typicalDays: 7,
      optimalConditionsDays: 10,
      currentConditionsDays: 8, // if temperature provided
      factors: ["Temperature control", "Humidity", "Handling practices"],
      confidence: 0.75
    },
    recommendations: [
      "Temperature is within optimal range",
      "Maximum total defects allowed: 14.0%",
      "Maximum decay allowed: 4.0%"
    ]
  }
}
```

### Usage Example (Frontend)
```typescript
import { buildCommodityProfile } from '@/lib/agents';

const loadCommodityProfile = async (
  commodity: string,
  shipmentDate: Date
) => {
  try {
    const profile = await buildCommodityProfile(
      commodity,
      shipmentDate,
      new Date(),
      33.5 // current temperature
    );
    
    // Auto-apply defect limits to inspection
    setDefectLimits(profile.defectLimits);
    setTemperatureLimits(profile.temperatureLimits);
    setDeliveryDay(profile.deliveryDay);
    
    // Display recommendations
    showRecommendations(profile.recommendations);
  } catch (error) {
    console.error('Failed to load profile:', error);
  }
};
```

### Features
- Automatic delivery day calculation (1-5) based on days since shipment
- PACA defect tolerance lookup by commodity and delivery day
- **US Grade Standard format parsing**: Understands formats like "15-8-3" (15% total, 8% serious, 3% decay) and "10-2" (10% total, 2% decay)
- **PACA table format understanding**: Correctly interprets PACA guidelines table numbers
- **Special tolerances handling**: Detects asterisk (*) commodities and warns to consult U.S. Grade Standards
- **Shipping method context**: Understands applicability to truck, rail, and international ocean shipments
- AI-powered shelf life estimation using GPT-4
- Temperature limit validation and recommendations
- Chilling injury warnings for susceptible commodities
- Comprehensive recommendations with format explanations

---

## 3. QC Agent

### Purpose
Performs statistical quality control inspection with proper sampling, item counting, and anomaly detection.

### API Endpoints

#### Option 1: Base64 Images
```
POST /api/agents/qc
Content-Type: application/json
```

#### Option 2: File Upload
```
POST /api/agents/qc/upload
Content-Type: multipart/form-data
```

### Request (Base64)
```json
{
  "images": ["base64string1", "base64string2", ...],
  "commodity": "Broccoli",
  "totalQuantity": 1000,
  "sampleSize": 50 // optional, auto-calculated if not provided
}
```

### Request (File Upload)
- `images` (File[], required) - Array of image files
- `commodity` (string, required) - Commodity name
- `totalQuantity` (number, required) - Total quantity in lot
- `sampleSize` (number, optional) - Required sample size

### Response
```typescript
{
  success: true,
  data: {
    sampleSize: 50, // Required sample size
    isValidSample: true, // Whether provided samples meet requirement
    totalCounted: 245, // Sum of all counts
    averageConfidence: 0.87,
    counts: [
      {
        count: 48,
        confidence: 0.92,
        description: "48 broccoli heads",
        imageIndex: 0
      },
      // ... more counts
    ],
    anomalies: [
      {
        type: "count_variance" | "visual_defect" | "sampling_issue" | "other",
        severity: "low" | "medium" | "high",
        description: "High variance in item counts",
        imageIndex: 2,
        confidence: 0.8
      }
    ],
    statistics: {
      mean: 49.0,
      median: 48,
      stdDev: 2.5,
      min: 45,
      max: 52
    },
    recommendations: [
      "Sample quality is good",
      "Based on sample mean (49.0), projected total count: 980 items"
    ]
  }
}
```

### Usage Example (Frontend)
```typescript
import { performQCInspection, fileToBase64 } from '@/lib/agents';

const performQC = async (
  imageFiles: File[],
  commodity: string,
  totalQuantity: number
) => {
  try {
    // Convert files to base64
    const images = await Promise.all(
      imageFiles.map(file => fileToBase64(file))
    );
    
    const result = await performQCInspection(
      images,
      commodity,
      totalQuantity
    );
    
    // Check if sample is valid
    if (!result.isValidSample) {
      alert(`Need ${result.sampleSize} samples, only have ${result.counts.length}`);
      return;
    }
    
    // Display results
    console.log('Total counted:', result.totalCounted);
    console.log('Average confidence:', result.averageConfidence);
    
    // Show anomalies
    result.anomalies.forEach(anomaly => {
      if (anomaly.severity === 'high') {
        alert(`High severity: ${anomaly.description}`);
      }
    });
    
    // Show recommendations
    result.recommendations.forEach(rec => {
      console.log('Recommendation:', rec);
    });
  } catch (error) {
    console.error('QC inspection failed:', error);
  }
};
```

### Features
- **Statistical Sampling**: AQL-based sample size calculation
  - Small lots (<100): 10% sample
  - Medium lots (100-1000): 5% sample, min 10
  - Large lots (1000-10000): 2% sample, min 50
  - Very large lots (>10000): 1% sample, min 200, max 1000

- **Item Counting**: GPT-4 Vision counts items in each image
- **Anomaly Detection**:
  - Statistical variance detection
  - Visual defect detection using GPT-4 Vision
  - Low confidence count warnings
  - Outlier detection

- **Statistics**: Mean, median, standard deviation, min, max
- **Recommendations**: Actionable insights based on results

---

## Integration Points

### 1. Inspection Creation Flow
The Mapper Agent should be integrated into the label scanning step:
- User scans label image
- Mapper Agent extracts and maps data
- Inspection form auto-populates with mapped values
- User reviews and confirms before submission

### 2. Inspection Plan Builder
The USDA Inspector Agent should be integrated when:
- User selects a commodity
- System automatically loads PACA profile
- Defect limits and temperature limits are displayed
- User can see shelf life estimates

### 3. Inspection Workflow
The QC Agent should be integrated when:
- User takes photos during inspection
- System automatically counts items in photos
- Statistical sampling validation occurs
- Anomalies are flagged for review

---

## Error Handling

All agents return standard error responses:
```json
{
  "success": false,
  "error": "Error message",
  "details": {} // optional, for validation errors
}
```

Common error codes:
- `400` - Bad request (missing/invalid parameters)
- `404` - Resource not found (e.g., commodity not in PACA)
- `500` - Internal server error

---

## Cost Considerations

All agents use OpenAI APIs directly:
- **Mapper Agent**: GPT-4 Vision (OCR) + GPT-4 (parsing) - ~$0.01-0.05 per label
- **USDA Inspector Agent**: GPT-4 (shelf life estimation) - ~$0.01 per profile
- **QC Agent**: GPT-4 Vision (counting + anomaly detection) - ~$0.02-0.10 per image

Total cost per inspection: ~$0.05-0.20 depending on number of images.

---

## Future Enhancements

1. **Caching**: Cache commodity profiles and shelf life estimates
2. **Batch Processing**: Process multiple images in parallel
3. **Confidence Thresholds**: Configurable confidence levels per agent
4. **Custom Sampling Rules**: Allow users to define custom AQL standards
5. **Historical Learning**: Learn from past inspections to improve accuracy

---

## Testing

Test each agent independently:

```bash
# Test Mapper Agent
curl -X POST http://localhost:3001/api/agents/mapper \
  -H "Authorization: Bearer <token>" \
  -F "planId=<plan-id>" \
  -F "image=@label.jpg"

# Test USDA Inspector Agent
curl -X POST http://localhost:3001/api/agents/usda-inspector \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "commodity": "Broccoli",
    "shipmentDate": "2024-01-15T00:00:00Z"
  }'

# Test QC Agent
curl -X POST http://localhost:3001/api/agents/qc \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "images": ["base64string1", "base64string2"],
    "commodity": "Broccoli",
    "totalQuantity": 1000
  }'
```

