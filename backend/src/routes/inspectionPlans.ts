import { Router, Request, Response } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { prisma } from '../index';
import { authenticateToken, requireRole, AuthRequest, getAccessibleUnitIds, hasUnitAccess } from '../middleware/auth';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const createPlanSchema = z.object({
  name: z.string().min(1),
  commodity: z.string().optional(),
  controlPoint: z.enum(['Field', 'Receiving', 'PackLine', 'ColdStorage', 'Shipping']).optional(),
  unitId: z.string(),
  usGradeStandard: z.string().optional(),
  optimumTransitTemp: z.number().optional(),
  pieceSamples: z.number().int().positive().optional(),
  cartonSamples: z.number().int().positive().optional(),
  fields: z.array(z.object({
    specId: z.string(),
    order: z.number(),
    required: z.boolean().default(false),
    lookupType: z.string().optional(),
  })),
});

const updatePlanSchema = createPlanSchema.partial();

// Get all inspection plans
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

    const plans = await prisma.inspectionPlan.findMany({
      where,
      include: {
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
        fields: {
          include: {
            spec: true,
          },
          orderBy: { order: 'asc' },
        },
        _count: {
          select: { inspections: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json({
      success: true,
      data: plans,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch inspection plans',
    });
  }
});

// Get inspection plan by ID
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const plan = await prisma.inspectionPlan.findUnique({
      where: { id: req.params.id },
      include: {
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
        fields: {
          include: {
            spec: true,
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Inspection plan not found',
      });
    }

    // Check unit access
    const hasAccess = await hasUnitAccess(req.userId!, plan.unitId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this inspection plan',
      });
    }

    res.json({
      success: true,
      data: plan,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch inspection plan',
    });
  }
});

// Create inspection plan (Org Admin or Unit Admin)
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = createPlanSchema.parse(req.body);

    // Check unit access
    const hasAccess = await hasUnitAccess(req.userId!, data.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    const plan = await prisma.inspectionPlan.create({
      data: {
        name: data.name,
        commodity: data.commodity,
        controlPoint: data.controlPoint,
        unitId: data.unitId,
        usGradeStandard: data.usGradeStandard,
        optimumTransitTemp: data.optimumTransitTemp,
        pieceSamples: data.pieceSamples,
        cartonSamples: data.cartonSamples,
        fields: {
          create: data.fields.map(field => ({
            specId: field.specId,
            order: field.order,
            required: field.required,
            lookupType: field.lookupType,
          })),
        },
      },
      include: {
        fields: {
          include: {
            spec: true,
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    res.status(201).json({
      success: true,
      data: plan,
    });
  } catch (error) {
    console.error('Error creating inspection plan:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    const errorMessage = error instanceof Error ? error.message : 'Failed to create inspection plan';
    res.status(500).json({
      success: false,
      error: errorMessage,
    });
  }
});

// Update inspection plan (Org Admin or Unit Admin)
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Check access to existing plan
    const existingPlan = await prisma.inspectionPlan.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!existingPlan) {
      return res.status(404).json({
        success: false,
        error: 'Inspection plan not found',
      });
    }

    const hasAccess = await hasUnitAccess(req.userId!, existingPlan.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const data = updatePlanSchema.parse(req.body);

    // If unitId is being changed, check access to new unit
    if (data.unitId && data.unitId !== existingPlan.unitId) {
      const hasNewUnitAccess = await hasUnitAccess(req.userId!, data.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
      if (!hasNewUnitAccess) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to new unit',
        });
      }
    }

    // If fields are being updated, delete old ones and create new ones
    if (data.fields) {
      await prisma.inspectionPlanField.deleteMany({
        where: { planId: req.params.id },
      });
    }

    const plan = await prisma.inspectionPlan.update({
      where: { id: req.params.id },
      data: {
        name: data.name,
        commodity: data.commodity,
        controlPoint: data.controlPoint,
        ...(data.unitId && { unitId: data.unitId }),
        ...(data.usGradeStandard !== undefined && { usGradeStandard: data.usGradeStandard }),
        ...(data.optimumTransitTemp !== undefined && { optimumTransitTemp: data.optimumTransitTemp }),
        ...(data.pieceSamples !== undefined && { pieceSamples: data.pieceSamples }),
        ...(data.cartonSamples !== undefined && { cartonSamples: data.cartonSamples }),
        ...(data.fields && {
          fields: {
            create: data.fields.map(field => ({
              specId: field.specId,
              order: field.order,
              required: field.required,
              lookupType: field.lookupType,
            })),
          },
        }),
      },
      include: {
        fields: {
          include: {
            spec: true,
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    res.json({
      success: true,
      data: plan,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    res.status(500).json({
      success: false,
      error: 'Failed to update inspection plan',
    });
  }
});

// Delete inspection plan (Org Admin or Unit Admin)
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Check access
    const plan = await prisma.inspectionPlan.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Inspection plan not found',
      });
    }

    const hasAccess = await hasUnitAccess(req.userId!, plan.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    await prisma.inspectionPlan.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Inspection plan deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete inspection plan',
    });
  }
});

// Regenerate API key (Org Admin or Unit Admin)
router.post('/:id/regenerate-api-key', async (req: AuthRequest, res: Response) => {
  try {
    // Check access
    const plan = await prisma.inspectionPlan.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Inspection plan not found',
      });
    }

    const hasAccess = await hasUnitAccess(req.userId!, plan.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const updatedPlan = await prisma.inspectionPlan.update({
      where: { id: req.params.id },
      data: {
        apiKey: crypto.randomUUID(),
      },
      select: {
        id: true,
        name: true,
        apiKey: true,
      },
    });

    res.json({
      success: true,
      data: updatedPlan,
      message: 'API key regenerated successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to regenerate API key',
    });
  }
});

// Get API key for a plan (authenticated users with unit access)
router.get('/:id/api-key', async (req: AuthRequest, res: Response) => {
  try {
    const plan = await prisma.inspectionPlan.findUnique({
      where: { id: req.params.id },
      select: { 
        id: true,
        name: true,
        apiKey: true,
        unitId: true,
      },
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Inspection plan not found',
      });
    }

    // Check unit access
    const hasAccess = await hasUnitAccess(req.userId!, plan.unitId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this inspection plan',
      });
    }

    res.json({
      success: true,
      data: {
        apiKey: plan.apiKey,
        planName: plan.name,
        apiUrl: `${req.protocol}://${req.get('host')}/api/public/inspections`,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get API key',
    });
  }
});

export default router;

