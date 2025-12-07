import { getCommodityGuidelines, getDeliveryDayGuidelines } from './pacaService';

export interface DefectCount {
  defectType: string;
  defectGroup: string;
  quantity: number;
}

export interface InspectionDefectData {
  totalQuantity: number;
  deliveryDay: number;
  defects: DefectCount[];
}

export interface PACAComplianceResult {
  pass: boolean;
  commodity: string;
  deliveryDay: number;
  totalQuantity: number;
  totalDefects: number;
  totalDefectsPercent: number;
  totalDefectsAllowed: number;
  seriousDefects: number;
  seriousDefectsPercent: number;
  seriousDefectsAllowed: number;
  decayDefects: number;
  decayPercent: number;
  decayAllowed: number;
  otherSeriousDefects: number;
  otherSeriousDefectsPercent: number;
  otherSeriousDefectsAllowed: number;
  minorDefects: number;
  minorDefectsPercent: number;
  minorDefectsAllowed: number;
  violations: string[];
}

/**
 * Calculate PACA compliance for an inspection
 */
export function calculatePACACompliance(
  commodity: string,
  defectData: InspectionDefectData
): PACAComplianceResult | null {
  // Get PACA guidelines for the commodity
  const guidelines = getCommodityGuidelines(commodity);
  if (!guidelines) {
    return null;
  }

  // Get delivery day guidelines
  const dayGuidelines = getDeliveryDayGuidelines(commodity, defectData.deliveryDay);
  if (!dayGuidelines) {
    return null;
  }

  const { totalQuantity, defects } = defectData;

  // Calculate defect totals by category
  let totalDefects = 0;
  let decayDefects = 0;
  let otherSeriousDefects = 0;
  let minorDefects = 0;

  // Group defects by their group type
  defects.forEach((defect) => {
    totalDefects += defect.quantity;

    const groupName = defect.defectGroup.toLowerCase();
    if (groupName.includes('decay')) {
      decayDefects += defect.quantity;
    } else if (
      groupName.includes('physical damage') ||
      groupName.includes('discoloration') ||
      groupName.includes('quality defects')
    ) {
      // Check if it's a serious defect (not minor)
      // For now, we'll consider all non-decay defects as "other serious"
      // unless they're explicitly marked as minor
      if (!groupName.includes('minor')) {
        otherSeriousDefects += defect.quantity;
      } else {
        minorDefects += defect.quantity;
      }
    } else {
      // Default to other serious if unclear
      otherSeriousDefects += defect.quantity;
    }
  });

  const seriousDefects = decayDefects + otherSeriousDefects;

  // Calculate percentages
  const totalDefectsPercent = totalQuantity > 0 ? (totalDefects / totalQuantity) * 100 : 0;
  const decayPercent = totalQuantity > 0 ? (decayDefects / totalQuantity) * 100 : 0;
  const seriousDefectsPercent = totalQuantity > 0 ? (seriousDefects / totalQuantity) * 100 : 0;
  const otherSeriousDefectsPercent = totalQuantity > 0 ? (otherSeriousDefects / totalQuantity) * 100 : 0;
  const minorDefectsPercent = totalQuantity > 0 ? (minorDefects / totalQuantity) * 100 : 0;

  // Check compliance
  const violations: string[] = [];

  if (totalDefectsPercent > dayGuidelines.total_defects_allowed_percent) {
    violations.push(
      `Total defects ${totalDefectsPercent.toFixed(1)}% exceeds allowed ${dayGuidelines.total_defects_allowed_percent}%`
    );
  }

  if (seriousDefectsPercent > dayGuidelines.serious_defects_allowed_percent) {
    violations.push(
      `Serious defects ${seriousDefectsPercent.toFixed(1)}% exceeds allowed ${dayGuidelines.serious_defects_allowed_percent}%`
    );
  }

  if (decayPercent > dayGuidelines.decay_allowed_percent) {
    violations.push(
      `Decay ${decayPercent.toFixed(1)}% exceeds allowed ${dayGuidelines.decay_allowed_percent}%`
    );
  }

  if (otherSeriousDefectsPercent > dayGuidelines.other_serious_defects_percent) {
    violations.push(
      `Other serious defects ${otherSeriousDefectsPercent.toFixed(1)}% exceeds allowed ${dayGuidelines.other_serious_defects_percent}%`
    );
  }

  if (minorDefectsPercent > dayGuidelines.minor_defects_allowed_percent) {
    violations.push(
      `Minor defects ${minorDefectsPercent.toFixed(1)}% exceeds allowed ${dayGuidelines.minor_defects_allowed_percent}%`
    );
  }

  const pass = violations.length === 0;

  return {
    pass,
    commodity,
    deliveryDay: defectData.deliveryDay,
    totalQuantity,
    totalDefects,
    totalDefectsPercent,
    totalDefectsAllowed: dayGuidelines.total_defects_allowed_percent,
    seriousDefects,
    seriousDefectsPercent,
    seriousDefectsAllowed: dayGuidelines.serious_defects_allowed_percent,
    decayDefects,
    decayPercent,
    decayAllowed: dayGuidelines.decay_allowed_percent,
    otherSeriousDefects,
    otherSeriousDefectsPercent,
    otherSeriousDefectsAllowed: dayGuidelines.other_serious_defects_percent,
    minorDefects,
    minorDefectsPercent,
    minorDefectsAllowed: dayGuidelines.minor_defects_allowed_percent,
    violations,
  };
}



