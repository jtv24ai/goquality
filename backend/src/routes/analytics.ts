import { Router, Response } from 'express';
import { prisma } from '../index';
import { authenticateToken, AuthRequest, getAccessibleUnitIds } from '../middleware/auth';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

/**
 * Get dashboard statistics
 * GET /api/analytics/dashboard
 */
router.get('/dashboard', async (req: AuthRequest, res: Response) => {
  try {
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    const { unitId, from, to } = req.query;

    // Build date filter
    const dateFilter: any = {};
    if (from) dateFilter.gte = new Date(from as string);
    if (to) {
      const toDate = new Date(to as string);
      toDate.setHours(23, 59, 59, 999);
      dateFilter.lte = toDate;
    }

    // Build unit filter
    let unitFilter = { in: accessibleUnitIds };
    if (unitId && accessibleUnitIds.includes(unitId as string)) {
      unitFilter = unitId as string;
    }

    // Total inspections
    const totalInspections = await prisma.inspection.count({
      where: {
        unitId: unitFilter,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
    });

    // Inspections by unit
    const inspectionsByUnit = await prisma.inspection.groupBy({
      by: ['unitId'],
      where: {
        unitId: { in: accessibleUnitIds },
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      _count: true,
    });

    // Get unit names
    const unitIds = inspectionsByUnit.map(i => i.unitId);
    const units = await prisma.unit.findMany({
      where: { id: { in: unitIds } },
      select: { id: true, name: true },
    });
    const unitMap = new Map(units.map(u => [u.id, u.name]));

    // Inspections by commodity
    const inspectionsByCommodity = await prisma.inspection.groupBy({
      by: ['planId'],
      where: {
        unitId: unitFilter,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      _count: true,
    });

    const planIds = inspectionsByCommodity.map(i => i.planId);
    const plans = await prisma.inspectionPlan.findMany({
      where: { id: { in: planIds } },
      select: { id: true, name: true, commodity: true },
    });
    const planMap = new Map(plans.map(p => [p.id, p]));

    const commodityStats = inspectionsByCommodity.reduce((acc, item) => {
      const plan = planMap.get(item.planId);
      if (plan && plan.commodity) {
        acc[plan.commodity] = (acc[plan.commodity] || 0) + item._count;
      }
      return acc;
    }, {} as Record<string, number>);

    // Inspections by control point
    const inspectionsByControlPoint = await prisma.inspection.groupBy({
      by: ['planId'],
      where: {
        unitId: unitFilter,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      _count: true,
    });

    const controlPointStats = inspectionsByControlPoint.reduce((acc, item) => {
      const plan = planMap.get(item.planId);
      if (plan && plan.controlPoint) {
        acc[plan.controlPoint] = (acc[plan.controlPoint] || 0) + item._count;
      }
      return acc;
    }, {} as Record<string, number>);

    // Inspections over time (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const inspectionsOverTime = await prisma.inspection.findMany({
      where: {
        unitId: unitFilter,
        createdAt: {
          gte: thirtyDaysAgo,
          ...(to && { lte: new Date(to as string) }),
        },
      },
      select: {
        createdAt: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    // Group by date
    const dailyStats = inspectionsOverTime.reduce((acc, inspection) => {
      const date = inspection.createdAt.toISOString().split('T')[0];
      acc[date] = (acc[date] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    res.json({
      success: true,
      data: {
        totalInspections,
        inspectionsByUnit: inspectionsByUnit.map(item => ({
          unitId: item.unitId,
          unitName: unitMap.get(item.unitId) || 'Unknown',
          count: item._count,
        })),
        inspectionsByCommodity: Object.entries(commodityStats).map(([commodity, count]) => ({
          commodity,
          count,
        })),
        inspectionsByControlPoint: Object.entries(controlPointStats).map(([controlPoint, count]) => ({
          controlPoint,
          count,
        })),
        inspectionsOverTime: Object.entries(dailyStats).map(([date, count]) => ({
          date,
          count,
        })),
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch dashboard statistics',
    });
  }
});

/**
 * Get supplier performance metrics
 * GET /api/analytics/supplier-performance
 */
router.get('/supplier-performance', async (req: AuthRequest, res: Response) => {
  try {
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    const { unitId, from, to } = req.query;

    // Build date filter
    const dateFilter: any = {};
    if (from) dateFilter.gte = new Date(from as string);
    if (to) {
      const toDate = new Date(to as string);
      toDate.setHours(23, 59, 59, 999);
      dateFilter.lte = toDate;
    }

    // Build unit filter
    let unitFilter = { in: accessibleUnitIds };
    if (unitId && accessibleUnitIds.includes(unitId as string)) {
      unitFilter = unitId as string;
    }

    // Get all inspections with their values
    const inspections = await prisma.inspection.findMany({
      where: {
        unitId: unitFilter,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      include: {
        values: {
          include: {
            field: {
              include: {
                spec: true,
              },
            },
          },
        },
      },
    });

    // Extract supplier/grower information from inspection values
    // Look for fields that might contain supplier/grower info
    const supplierFieldNames = ['supplier', 'grower', 'vendor', 'source'];
    const supplierData: Record<string, {
      name: string;
      inspections: number;
      totalInspections: number;
      qualityScore: number;
      defectCount: number;
      passRate: number;
    }> = {};

    inspections.forEach((inspection) => {
      // Find supplier/grower field
      let supplierName = 'Unknown';
      const supplierValue = inspection.values.find(v => {
        const fieldName = v.field.spec.name.toLowerCase();
        return supplierFieldNames.some(name => fieldName.includes(name));
      });

      if (supplierValue && supplierValue.value) {
        try {
          const parsed = JSON.parse(supplierValue.value);
          supplierName = typeof parsed === 'string' ? parsed : String(parsed);
        } catch {
          supplierName = supplierValue.value;
        }
      }

      if (!supplierData[supplierName]) {
        supplierData[supplierName] = {
          name: supplierName,
          inspections: 0,
          totalInspections: 0,
          qualityScore: 0,
          defectCount: 0,
          passRate: 0,
        };
      }

      supplierData[supplierName].totalInspections++;

      // Look for quality-related fields
      const qualityFields = inspection.values.filter(v => {
        const fieldName = v.field.spec.name.toLowerCase();
        return fieldName.includes('defect') || 
               fieldName.includes('quality') || 
               fieldName.includes('score') ||
               fieldName.includes('grade');
      });

      // Calculate quality metrics
      let hasDefects = false;
      let qualityScore = 0;
      let scoreCount = 0;

      qualityFields.forEach(v => {
        if (v.value) {
          try {
            const parsed = JSON.parse(v.value);
            const fieldName = v.field.spec.name.toLowerCase();
            
            if (fieldName.includes('defect') && parsed > 0) {
              hasDefects = true;
              supplierData[supplierName].defectCount += Number(parsed) || 0;
            }
            
            if (fieldName.includes('score') || fieldName.includes('grade')) {
              qualityScore += Number(parsed) || 0;
              scoreCount++;
            }
          } catch {
            // Not JSON
          }
        }
      });

      if (scoreCount > 0) {
        supplierData[supplierName].qualityScore += qualityScore / scoreCount;
        supplierData[supplierName].inspections++;
      }

      // Calculate pass rate (inspections without defects)
      if (!hasDefects) {
        supplierData[supplierName].passRate++;
      }
    });

    // Calculate final metrics
    const supplierPerformance = Object.values(supplierData).map(supplier => ({
      name: supplier.name,
      totalInspections: supplier.totalInspections,
      averageQualityScore: supplier.inspections > 0 
        ? supplier.qualityScore / supplier.inspections 
        : 0,
      totalDefects: supplier.defectCount,
      passRate: supplier.totalInspections > 0
        ? (supplier.passRate / supplier.totalInspections) * 100
        : 0,
    })).sort((a, b) => b.totalInspections - a.totalInspections);

    res.json({
      success: true,
      data: supplierPerformance,
    });
  } catch (error) {
    console.error('Error fetching supplier performance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch supplier performance',
    });
  }
});

/**
 * Get quality metrics
 * GET /api/analytics/quality-metrics
 */
router.get('/quality-metrics', async (req: AuthRequest, res: Response) => {
  try {
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    const { unitId, from, to } = req.query;

    // Build date filter
    const dateFilter: any = {};
    if (from) dateFilter.gte = new Date(from as string);
    if (to) {
      const toDate = new Date(to as string);
      toDate.setHours(23, 59, 59, 999);
      dateFilter.lte = toDate;
    }

    // Build unit filter
    let unitFilter = { in: accessibleUnitIds };
    if (unitId && accessibleUnitIds.includes(unitId as string)) {
      unitFilter = unitId as string;
    }

    // Get all inspections with their values
    const inspections = await prisma.inspection.findMany({
      where: {
        unitId: unitFilter,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      include: {
        values: {
          include: {
            field: {
              include: {
                spec: true,
              },
            },
          },
        },
      },
    });

    let totalInspections = inspections.length;
    let inspectionsWithDefects = 0;
    let totalDefects = 0;
    let totalQualityScore = 0;
    let qualityScoreCount = 0;
    let passCount = 0;

    inspections.forEach((inspection) => {
      let hasDefects = false;
      let inspectionQualityScore = 0;
      let inspectionScoreCount = 0;

      inspection.values.forEach(v => {
        if (v.value) {
          try {
            const parsed = JSON.parse(v.value);
            const fieldName = v.field.spec.name.toLowerCase();
            
            if (fieldName.includes('defect')) {
              const defectCount = Number(parsed) || 0;
              if (defectCount > 0) {
                hasDefects = true;
                totalDefects += defectCount;
              }
            }
            
            if (fieldName.includes('score') || fieldName.includes('grade')) {
              const score = Number(parsed) || 0;
              inspectionQualityScore += score;
              inspectionScoreCount++;
            }
          } catch {
            // Not JSON
          }
        }
      });

      if (hasDefects) {
        inspectionsWithDefects++;
      } else {
        passCount++;
      }

      if (inspectionScoreCount > 0) {
        totalQualityScore += inspectionQualityScore / inspectionScoreCount;
        qualityScoreCount++;
      }
    });

    const averageQualityScore = qualityScoreCount > 0 
      ? totalQualityScore / qualityScoreCount 
      : 0;
    const passRate = totalInspections > 0 
      ? (passCount / totalInspections) * 100 
      : 0;
    const defectRate = totalInspections > 0
      ? (inspectionsWithDefects / totalInspections) * 100
      : 0;
    const averageDefectsPerInspection = totalInspections > 0
      ? totalDefects / totalInspections
      : 0;

    res.json({
      success: true,
      data: {
        totalInspections,
        passRate,
        defectRate,
        averageQualityScore,
        totalDefects,
        averageDefectsPerInspection,
        inspectionsWithDefects,
        passCount,
      },
    });
  } catch (error) {
    console.error('Error fetching quality metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch quality metrics',
    });
  }
});

export default router;

