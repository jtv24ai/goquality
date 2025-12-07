import OpenAI from 'openai';
import { countItemsInImage, CountingResult } from './countingService';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface QCInspectionResult {
  sampleSize: number;
  isValidSample: boolean;
  totalCounted: number;
  averageConfidence: number;
  counts: Array<CountingResult & { imageIndex: number }>;
  anomalies: QualityAnomaly[];
  statistics: {
    mean: number;
    median: number;
    stdDev: number;
    min: number;
    max: number;
  };
  recommendations: string[];
}

export interface QualityAnomaly {
  type: 'count_variance' | 'visual_defect' | 'sampling_issue' | 'other';
  severity: 'low' | 'medium' | 'high';
  description: string;
  imageIndex?: number;
  confidence: number;
}

/**
 * QC Agent: Performs quality control inspection with statistical sampling and image analysis
 */
export async function performQCInspection(
  images: string[],
  commodity: string,
  totalQuantity: number,
  sampleSize?: number
): Promise<QCInspectionResult> {
  try {
    // 1. Calculate required sample size
    const requiredSampleSize =
      sampleSize || calculateSampleSize(totalQuantity);

    // 2. Validate sample size
    const isValidSample = images.length >= requiredSampleSize;

    // 3. Count items in each image
    const counts = await Promise.all(
      images.map(async (imageBase64, index) => {
        const result = await countItemsInImage(imageBase64, commodity);
        return {
          ...result,
          imageIndex: index,
        };
      })
    );

    // 4. Calculate statistics
    const countValues = counts.map(c => c.count);
    const statistics = calculateStatistics(countValues);

    // 5. Detect anomalies
    const anomalies = await detectAnomalies(
      images,
      counts,
      commodity,
      statistics
    );

    // 6. Generate recommendations
    const recommendations = generateQCRecommendations(
      counts,
      statistics,
      anomalies,
      isValidSample,
      requiredSampleSize,
      totalQuantity
    );

    // 7. Calculate total counted and average confidence
    const totalCounted = counts.reduce((sum, c) => sum + c.count, 0);
    const averageConfidence =
      counts.reduce((sum, c) => sum + c.confidence, 0) / counts.length;

    return {
      sampleSize: requiredSampleSize,
      isValidSample,
      totalCounted,
      averageConfidence,
      counts,
      anomalies,
      statistics,
      recommendations,
    };
  } catch (error) {
    console.error('Error in QC agent:', error);
    throw new Error('Failed to perform QC inspection');
  }
}

/**
 * Calculate required sample size based on total quantity
 * Uses AQL (Acceptable Quality Level) standards
 */
function calculateSampleSize(totalQuantity: number): number {
  // AQL-based sampling:
  // - Small lots (<100): 10% sample
  // - Medium lots (100-1000): 5% sample, min 10
  // - Large lots (1000-10000): 2% sample, min 50
  // - Very large lots (>10000): 1% sample, min 200, max 1000

  if (totalQuantity < 100) {
    return Math.max(5, Math.ceil(totalQuantity * 0.1));
  } else if (totalQuantity < 1000) {
    return Math.max(10, Math.ceil(totalQuantity * 0.05));
  } else if (totalQuantity < 10000) {
    return Math.max(50, Math.ceil(totalQuantity * 0.02));
  } else {
    return Math.min(1000, Math.max(200, Math.ceil(totalQuantity * 0.01)));
  }
}

/**
 * Calculate statistical measures
 */
function calculateStatistics(values: number[]): {
  mean: number;
  median: number;
  stdDev: number;
  min: number;
  max: number;
} {
  if (values.length === 0) {
    return { mean: 0, median: 0, stdDev: 0, min: 0, max: 0 };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const median =
    sorted.length % 2 === 0
      ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
      : sorted[Math.floor(sorted.length / 2)];

  const variance =
    values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  const stdDev = Math.sqrt(variance);

  return {
    mean: Math.round(mean * 100) / 100,
    median,
    stdDev: Math.round(stdDev * 100) / 100,
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

/**
 * Detect quality anomalies using AI and statistical analysis
 */
async function detectAnomalies(
  images: string[],
  counts: Array<CountingResult & { imageIndex: number }>,
  commodity: string,
  statistics: { mean: number; stdDev: number; min: number; max: number }
): Promise<QualityAnomaly[]> {
  const anomalies: QualityAnomaly[] = [];

  // 1. Statistical anomalies - high variance in counts
  if (statistics.stdDev > statistics.mean * 0.3) {
    anomalies.push({
      type: 'count_variance',
      severity: 'medium',
      description: `High variance in item counts across samples. Standard deviation (${statistics.stdDev.toFixed(1)}) is >30% of mean (${statistics.mean.toFixed(1)}).`,
      confidence: 0.8,
    });
  }

  // 2. Outliers in counts
  const outlierThreshold = statistics.mean + 2 * statistics.stdDev;
  counts.forEach((count, index) => {
    if (count.count > outlierThreshold || count.count < statistics.mean - 2 * statistics.stdDev) {
      anomalies.push({
        type: 'count_variance',
        severity: 'low',
        description: `Unusual count in image ${index + 1}: ${count.count} (mean: ${statistics.mean.toFixed(1)})`,
        imageIndex: index,
        confidence: 0.7,
      });
    }
  });

  // 3. Low confidence counts
  counts.forEach((count, index) => {
    if (count.confidence < 0.6) {
      anomalies.push({
        type: 'sampling_issue',
        severity: 'medium',
        description: `Low confidence (${(count.confidence * 100).toFixed(0)}%) in count for image ${index + 1}. Manual verification recommended.`,
        imageIndex: index,
        confidence: 0.8,
      });
    }
  });

  // 4. Visual defect detection using GPT-4 Vision (sample first few images)
  const imagesToAnalyze = images.slice(0, Math.min(3, images.length));
  for (let i = 0; i < imagesToAnalyze.length; i++) {
    try {
      const visualAnomalies = await detectVisualDefects(
        imagesToAnalyze[i],
        commodity,
        i
      );
      anomalies.push(...visualAnomalies);
    } catch (error) {
      console.error(`Error detecting visual defects in image ${i}:`, error);
    }
  }

  return anomalies;
}

/**
 * Detect visual defects in an image using GPT-4 Vision
 */
async function detectVisualDefects(
  imageBase64: string,
  commodity: string,
  imageIndex: number
): Promise<QualityAnomaly[]> {
  const prompt = `Analyze this image of ${commodity} for quality control inspection. Look for:
- Visible defects (decay, bruising, discoloration, physical damage)
- Quality issues
- Unusual patterns or anomalies

Return JSON array of anomalies found (empty array if none):
[
  {
    "type": "visual_defect",
    "severity": "low|medium|high",
    "description": "detailed description",
    "confidence": 0.0-1.0
  }
]`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4-vision-preview',
      messages: [
        {
          role: 'system',
          content:
            'You are a quality control inspector. Return only valid JSON arrays.',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`,
              },
            },
          ],
        },
      ],
      response_format: { type: 'json_object' },
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(content);
    const defects = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.anomalies)
      ? parsed.anomalies
      : Array.isArray(parsed.defects)
      ? parsed.defects
      : [];

    return defects.map((defect: any) => ({
      type: 'visual_defect' as const,
      severity: defect.severity || 'medium',
      description: defect.description || 'Visual defect detected',
      imageIndex,
      confidence: Math.max(0, Math.min(1, defect.confidence || 0.7)),
    }));
  } catch (error) {
    console.error('Error detecting visual defects:', error);
    return [];
  }
}

/**
 * Generate QC recommendations
 */
function generateQCRecommendations(
  counts: Array<CountingResult & { imageIndex: number }>,
  statistics: { mean: number; stdDev: number },
  anomalies: QualityAnomaly[],
  isValidSample: boolean,
  requiredSampleSize: number,
  totalQuantity: number
): string[] {
  const recommendations: string[] = [];

  // Sample size recommendations
  if (!isValidSample) {
    recommendations.push(
      `Insufficient sample size. Required: ${requiredSampleSize} samples, provided: ${counts.length}. Additional samples needed for statistical validity.`
    );
  }

  // Statistical recommendations
  if (statistics.stdDev > statistics.mean * 0.2) {
    recommendations.push(
      'High variance detected in sample counts. Consider taking additional samples or investigating potential quality inconsistencies.'
    );
  }

  // Anomaly-based recommendations
  const highSeverityAnomalies = anomalies.filter(a => a.severity === 'high');
  if (highSeverityAnomalies.length > 0) {
    recommendations.push(
      `${highSeverityAnomalies.length} high-severity anomaly(ies) detected. Immediate review recommended.`
    );
  }

  const lowConfidenceCounts = counts.filter(c => c.confidence < 0.7);
  if (lowConfidenceCounts.length > 0) {
    recommendations.push(
      `${lowConfidenceCounts.length} count(s) have low confidence. Manual verification recommended for these samples.`
    );
  }

  // Overall quality assessment
  const avgConfidence =
    counts.reduce((sum, c) => sum + c.confidence, 0) / counts.length;
  if (avgConfidence >= 0.8 && anomalies.length === 0 && isValidSample) {
    recommendations.push(
      'Sample quality is good. Statistical sampling requirements met, counts are consistent, and no anomalies detected.'
    );
  }

  // Projection recommendation
  if (isValidSample && counts.length > 0) {
    const projectedTotal = (statistics.mean * totalQuantity) / counts.length;
    recommendations.push(
      `Based on sample mean (${statistics.mean.toFixed(1)}), projected total count: ${Math.round(projectedTotal)} items.`
    );
  }

  return recommendations;
}



