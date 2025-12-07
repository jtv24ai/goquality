import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticateToken, requireRole, AuthRequest, getAccessibleUnitIds, hasUnitAccess } from '../middleware/auth';
import { UnitRole, ControlPoint } from '@prisma/client';
import { getCommodityGuidelines } from '../services/pacaService';
import { populateUSDADefects, getUSDADefectsForCommodity } from '../services/ai/usdaDefectService';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const createSpecificationSchema = z.object({
  commodity: z.string().min(1),
  controlPoint: z.enum(['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping']),
  unitId: z.string(),
  usGradeStandard: z.string().optional(),
  optimumTransitTemp: z.number().optional(),
  description: z.string().optional(),
  pacaGuidelines: z.any().optional(),
  defectIds: z.array(z.string()).optional(),
  metadata: z.any().optional(),
});

const updateSpecificationSchema = createSpecificationSchema.partial();

// Get all specifications (filtered by unit access)
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { commodity, controlPoint, unitId } = req.query;

    // Get accessible unit IDs
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);

    const where: any = {
      unitId: {
        in: accessibleUnitIds,
      },
    };

    // Filter by specific unit if provided and accessible
    if (unitId) {
      if (accessibleUnitIds.includes(unitId as string)) {
        where.unitId = unitId as string;
      } else {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this unit',
        });
      }
    }

    if (commodity) where.commodity = commodity as string;
    if (controlPoint) where.controlPoint = controlPoint as string;

    const specifications = await prisma.commoditySpecification.findMany({
      where,
      include: {
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { commodity: 'asc' },
        { controlPoint: 'asc' },
      ],
    });

    res.json({
      success: true,
      data: specifications,
    });
  } catch (error) {
    console.error('Error fetching specifications:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch specifications',
    });
  }
});

// Get specification by ID
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const specification = await prisma.commoditySpecification.findUnique({
      where: { id: req.params.id },
      include: {
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!specification) {
      return res.status(404).json({
        success: false,
        error: 'Specification not found',
      });
    }

    // Check unit access
    const hasAccess = await hasUnitAccess(req.userId!, specification.unitId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this specification',
      });
    }

    // Load defect details if defectIds are present
    let defects: any[] = [];
    if (specification.defectIds && specification.defectIds.length > 0) {
      defects = await prisma.defectType.findMany({
        where: {
          id: { in: specification.defectIds },
          unitId: specification.unitId,
        },
        include: {
          group: {
            select: {
              name: true,
            },
          },
        },
      });
    }

    res.json({
      success: true,
      data: {
        ...specification,
        defects,
      },
    });
  } catch (error) {
    console.error('Error fetching specification:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch specification',
    });
  }
});

// Get specification by commodity and control point
router.get('/commodity/:commodity/control-point/:controlPoint', async (req: AuthRequest, res: Response) => {
  try {
    const { commodity, controlPoint } = req.params;
    const { unitId } = req.query;

    if (!unitId || typeof unitId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'unitId is required',
      });
    }

    // Check unit access
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    if (!accessibleUnitIds.includes(unitId)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    const specification = await prisma.commoditySpecification.findUnique({
      where: {
        commodity_controlPoint_unitId: {
          commodity: decodeURIComponent(commodity),
          controlPoint: controlPoint as ControlPoint,
          unitId: unitId,
        },
      },
      include: {
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!specification) {
      return res.status(404).json({
        success: false,
        error: 'Specification not found',
      });
    }

    // Load defect details
    let defects: any[] = [];
    if (specification.defectIds && specification.defectIds.length > 0) {
      defects = await prisma.defectType.findMany({
        where: {
          id: { in: specification.defectIds },
          unitId: specification.unitId,
        },
        include: {
          group: {
            select: {
              name: true,
            },
          },
        },
      });
    }

    res.json({
      success: true,
      data: {
        ...specification,
        defects,
      },
    });
  } catch (error) {
    console.error('Error fetching specification:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch specification',
    });
  }
});

// Create specification (Org Admin or Unit Admin)
router.post('/', requireRole(UnitRole.UNIT_ADMIN, UnitRole.ORG_ADMIN), async (req: AuthRequest, res: Response) => {
  try {
    const data = createSpecificationSchema.parse(req.body);

    // Check unit access
    const hasAccess = await hasUnitAccess(req.userId!, data.unitId, [UnitRole.ORG_ADMIN, UnitRole.UNIT_ADMIN]);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    // Auto-load PACA guidelines if not provided
    let pacaGuidelines = data.pacaGuidelines;
    if (!pacaGuidelines) {
      const guidelines = getCommodityGuidelines(data.commodity);
      if (guidelines) {
        pacaGuidelines = guidelines;
        // Also set usGradeStandard and optimumTransitTemp if not provided
        if (!data.usGradeStandard) {
          data.usGradeStandard = guidelines.us_grade_standard || undefined;
        }
        if (!data.optimumTransitTemp) {
          data.optimumTransitTemp = guidelines.optimum_transit_temp_f || undefined;
        }
      }
    }

    // Auto-populate defects if not provided
    let defectIds = data.defectIds || [];
    if (defectIds.length === 0) {
      try {
        await populateUSDADefects(data.commodity, data.unitId);
        const defects = await getUSDADefectsForCommodity(data.commodity, data.unitId);
        defectIds = defects.map(d => d.id);
      } catch (error) {
        console.warn('Failed to auto-populate defects:', error);
      }
    }

    const specification = await prisma.commoditySpecification.create({
      data: {
        commodity: data.commodity,
        controlPoint: data.controlPoint,
        unitId: data.unitId,
        usGradeStandard: data.usGradeStandard,
        optimumTransitTemp: data.optimumTransitTemp,
        description: data.description,
        pacaGuidelines: pacaGuidelines as any,
        defectIds: defectIds,
        metadata: data.metadata as any,
        createdBy: req.userId!,
      },
    });

    res.status(201).json({
      success: true,
      data: specification,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    console.error('Error creating specification:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create specification',
    });
  }
});

// Update specification (Org Admin or Unit Admin)
router.put('/:id', requireRole(UnitRole.UNIT_ADMIN, UnitRole.ORG_ADMIN), async (req: AuthRequest, res: Response) => {
  try {
    const existingSpec = await prisma.commoditySpecification.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!existingSpec) {
      return res.status(404).json({
        success: false,
        error: 'Specification not found',
      });
    }

    // Check access
    const hasAccess = await hasUnitAccess(req.userId!, existingSpec.unitId, [UnitRole.ORG_ADMIN, UnitRole.UNIT_ADMIN]);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const data = updateSpecificationSchema.parse(req.body);

    const specification = await prisma.commoditySpecification.update({
      where: { id: req.params.id },
      data: {
        commodity: data.commodity,
        controlPoint: data.controlPoint,
        unitId: data.unitId,
        usGradeStandard: data.usGradeStandard,
        optimumTransitTemp: data.optimumTransitTemp,
        description: data.description,
        pacaGuidelines: data.pacaGuidelines as any,
        defectIds: data.defectIds,
        metadata: data.metadata as any,
      },
    });

    res.json({
      success: true,
      data: specification,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    console.error('Error updating specification:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update specification',
    });
  }
});

// Copy specification to other control points
router.post('/:id/copy', requireRole(UnitRole.UNIT_ADMIN, UnitRole.ORG_ADMIN), async (req: AuthRequest, res: Response) => {
  try {
    const { targetControlPoints } = req.body;

    if (!Array.isArray(targetControlPoints) || targetControlPoints.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'targetControlPoints array is required',
      });
    }

    const sourceSpec = await prisma.commoditySpecification.findUnique({
      where: { id: req.params.id },
    });

    if (!sourceSpec) {
      return res.status(404).json({
        success: false,
        error: 'Source specification not found',
      });
    }

    // Check access
    const hasAccess = await hasUnitAccess(req.userId!, sourceSpec.unitId, [UnitRole.ORG_ADMIN, UnitRole.UNIT_ADMIN]);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const createdSpecs = [];

    for (const targetControlPoint of targetControlPoints) {
      // Skip if copying to same control point
      if (targetControlPoint === sourceSpec.controlPoint) {
        continue;
      }

      // Check if specification already exists for this control point
      const existing = await prisma.commoditySpecification.findUnique({
        where: {
          commodity_controlPoint_unitId: {
            commodity: sourceSpec.commodity,
            controlPoint: targetControlPoint as ControlPoint,
            unitId: sourceSpec.unitId,
          },
        },
      });

      if (existing) {
        // Update existing
        const updated = await prisma.commoditySpecification.update({
          where: { id: existing.id },
          data: {
            usGradeStandard: sourceSpec.usGradeStandard,
            optimumTransitTemp: sourceSpec.optimumTransitTemp,
            description: sourceSpec.description,
            pacaGuidelines: sourceSpec.pacaGuidelines,
            defectIds: sourceSpec.defectIds,
            metadata: sourceSpec.metadata,
          },
        });
        createdSpecs.push(updated);
      } else {
        // Create new
        const newSpec = await prisma.commoditySpecification.create({
          data: {
            commodity: sourceSpec.commodity,
            controlPoint: targetControlPoint as ControlPoint,
            unitId: sourceSpec.unitId,
            usGradeStandard: sourceSpec.usGradeStandard,
            optimumTransitTemp: sourceSpec.optimumTransitTemp,
            description: sourceSpec.description,
            pacaGuidelines: sourceSpec.pacaGuidelines,
            defectIds: sourceSpec.defectIds,
            metadata: sourceSpec.metadata,
            createdBy: req.userId!,
          },
        });
        createdSpecs.push(newSpec);
      }
    }

    res.json({
      success: true,
      data: {
        copied: createdSpecs.length,
        specifications: createdSpecs,
      },
    });
  } catch (error) {
    console.error('Error copying specification:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to copy specification',
    });
  }
});

// Delete specification (Org Admin or Unit Admin)
router.delete('/:id', requireRole(UnitRole.UNIT_ADMIN, UnitRole.ORG_ADMIN), async (req: AuthRequest, res: Response) => {
  try {
    const spec = await prisma.commoditySpecification.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!spec) {
      return res.status(404).json({
        success: false,
        error: 'Specification not found',
      });
    }

    const hasAccess = await hasUnitAccess(req.userId!, spec.unitId, [UnitRole.ORG_ADMIN, UnitRole.UNIT_ADMIN]);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    await prisma.commoditySpecification.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Specification deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting specification:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete specification',
    });
  }
});

export default router;



