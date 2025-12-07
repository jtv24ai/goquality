import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticateToken, AuthRequest, getAccessibleUnitIds } from '../middleware/auth';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const createInspectionSchema = z.object({
  planId: z.string(),
  inspectorIds: z.array(z.string()).min(1),
  values: z.array(z.object({
    fieldId: z.string(),
    value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  })),
  unitId: z.string().optional(), // Optional - will use plan's unit if not provided
  deliveryDay: z.number().min(1).max(5).optional(), // Delivery day for PACA calculation
});

// Get all inspections
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const {
      from,
      to,
      commodity,
      controlPoint,
      facility,
      variety,
      grower,
      customer,
      inspectorId,
      unitId,
    } = req.query;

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

    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from as string);
      if (to) where.createdAt.lte = new Date(to as string);
    }

    if (commodity || controlPoint) {
      where.plan = {};
      if (commodity) where.plan.commodity = commodity as string;
      if (controlPoint) where.plan.controlPoint = controlPoint as string;
    }

    if (inspectorId) {
      where.inspectors = {
        some: {
          inspectorId: inspectorId as string,
        },
      };
    }

    const inspections = await prisma.inspection.findMany({
      where,
      include: {
        plan: {
          include: {
            fields: {
              include: {
                spec: true,
              },
            },
          },
        },
        inspectors: {
          include: {
            inspector: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        values: {
          include: {
            field: {
              include: {
                spec: true,
              },
            },
          },
        },
        photos: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100, // Limit to 100 for now
    });

    res.json({
      success: true,
      data: inspections,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch inspections',
    });
  }
});

// Get inspection by ID
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: req.params.id },
      include: {
        plan: {
          include: {
            fields: {
              include: {
                spec: true,
              },
              orderBy: { order: 'asc' },
            },
          },
        },
        inspectors: {
          include: {
            inspector: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        values: {
          include: {
            field: {
              include: {
                spec: true,
              },
            },
          },
        },
        photos: true,
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!inspection) {
      return res.status(404).json({
        success: false,
        error: 'Inspection not found',
      });
    }

    // Check unit access
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    if (!accessibleUnitIds.includes(inspection.unitId)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this inspection',
      });
    }

    res.json({
      success: true,
      data: inspection,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch inspection',
    });
  }
});

// Create inspection
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = createInspectionSchema.parse(req.body);

    // Verify plan exists and get its unit
    const plan = await prisma.inspectionPlan.findUnique({
      where: { id: data.planId },
      include: { fields: true },
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Inspection plan not found',
      });
    }

    // Determine unit ID (use provided unitId or plan's unitId)
    const unitId = data.unitId || plan.unitId;

    // Check unit access
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    if (!accessibleUnitIds.includes(unitId)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    // Create inspection with inspectors and values
    const inspection = await prisma.inspection.create({
      data: {
        planId: data.planId,
        unitId: unitId,
        deliveryDay: data.deliveryDay,
        inspectors: {
          create: data.inspectorIds.map(inspectorId => ({
            inspectorId,
          })),
        },
        values: {
          create: data.values.map(val => ({
            fieldId: val.fieldId,
            value: val.value !== null ? JSON.stringify(val.value) : null,
          })),
        },
      },
      include: {
        plan: {
          include: {
            fields: {
              include: {
                spec: true,
              },
            },
          },
        },
        inspectors: {
          include: {
            inspector: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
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

    res.status(201).json({
      success: true,
      data: inspection,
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
      error: 'Failed to create inspection',
    });
  }
});

// Update inspection
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { values, inspectorIds, deliveryDay } = req.body;

    const updateData: any = {};

    if (deliveryDay !== undefined) {
      updateData.deliveryDay = deliveryDay;
    }

    if (inspectorIds) {
      // Update inspectors
      await prisma.inspectorInspection.deleteMany({
        where: { inspectionId: req.params.id },
      });
      updateData.inspectors = {
        create: inspectorIds.map((inspectorId: string) => ({
          inspectorId,
        })),
      };
    }

    if (values) {
      // Update values
      await prisma.inspectionValue.deleteMany({
        where: { inspectionId: req.params.id },
      });
      updateData.values = {
        create: values.map((val: any) => ({
          fieldId: val.fieldId,
          value: val.value !== null ? JSON.stringify(val.value) : null,
        })),
      };
    }

    const inspection = await prisma.inspection.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        plan: {
          include: {
            fields: {
              include: {
                spec: true,
              },
            },
          },
        },
        inspectors: {
          include: {
            inspector: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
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

    res.json({
      success: true,
      data: inspection,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to update inspection',
    });
  }
});

// Delete inspection
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    await prisma.inspection.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Inspection deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete inspection',
    });
  }
});

export default router;

