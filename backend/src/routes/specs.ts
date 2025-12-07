import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticateToken, requireRole, AuthRequest, getAccessibleUnitIds, hasUnitAccess } from '../middleware/auth';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const createSpecSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['Text', 'Integer', 'Decimal', 'Boolean', 'Date', 'Temperature', 'Weight', 'Percent', 'List', 'Score']),
  description: z.string().optional(),
  listValues: z.array(z.string()).optional(),
  unitId: z.string().optional(), // Optional - null means shared across all units
});

const updateSpecSchema = createSpecSchema.partial();

// Get all specs (unit-specific and shared)
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { unitId } = req.query;

    // Get accessible unit IDs
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);

    // Build where clause - always include shared specs (unitId: null)
    const where: any = {
      OR: [
        { unitId: null }, // Shared specs - always accessible
      ],
    };

    // Add unit-specific specs if user has accessible units
    if (accessibleUnitIds.length > 0) {
      where.OR.push({ unitId: { in: accessibleUnitIds } });
    }

    // Filter by specific unit if provided and accessible
    if (unitId) {
      if (accessibleUnitIds.includes(unitId as string)) {
        where.OR = [
          { unitId: null }, // Shared specs
          { unitId: unitId as string },
        ];
      } else {
        // If filtering by unit but not accessible, only show shared specs
        where.OR = [
          { unitId: null },
        ];
      }
    }

    const specs = await prisma.spec.findMany({
      where,
      include: {
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json({
      success: true,
      data: specs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch specs',
    });
  }
});

// Get spec by ID
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const spec = await prisma.spec.findUnique({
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

    if (!spec) {
      return res.status(404).json({
        success: false,
        error: 'Spec not found',
      });
    }

    // Check access (shared specs are accessible to all, unit specs need unit access)
    if (spec.unitId) {
      const hasAccess = await hasUnitAccess(req.userId!, spec.unitId);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this spec',
        });
      }
    }

    res.json({
      success: true,
      data: spec,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch spec',
    });
  }
});

// Create spec (Org Admin or Unit Admin)
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = createSpecSchema.parse(req.body);

    // If unitId provided, check access
    if (data.unitId) {
      const hasAccess = await hasUnitAccess(req.userId!, data.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this unit',
        });
      }
    }

    const spec = await prisma.spec.create({
      data: {
        name: data.name,
        type: data.type,
        description: data.description,
        listValues: data.listValues || [],
        unitId: data.unitId || null,
      },
    });

    res.status(201).json({
      success: true,
      data: spec,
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
      error: 'Failed to create spec',
    });
  }
});

// Update spec (Org Admin or Unit Admin)
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Check access to existing spec
    const existingSpec = await prisma.spec.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!existingSpec) {
      return res.status(404).json({
        success: false,
        error: 'Spec not found',
      });
    }

    // Shared specs can be updated by org admins, unit specs need unit access
    if (existingSpec.unitId) {
      const hasAccess = await hasUnitAccess(req.userId!, existingSpec.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          error: 'Access denied',
        });
      }
    } else {
      // Shared spec - only org admin can update
      const user = await prisma.user.findUnique({
        where: { id: req.userId },
        include: { units: true },
      });
      const isOrgAdmin = user?.units.some(uu => uu.role === 'ORG_ADMIN');
      if (!isOrgAdmin) {
        return res.status(403).json({
          success: false,
          error: 'Only organization administrators can update shared specs',
        });
      }
    }

    const data = updateSpecSchema.parse(req.body);

    // If unitId is being changed, check access to new unit
    if (data.unitId !== undefined && data.unitId !== existingSpec.unitId) {
      if (data.unitId) {
        const hasNewUnitAccess = await hasUnitAccess(req.userId!, data.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
        if (!hasNewUnitAccess) {
          return res.status(403).json({
            success: false,
            error: 'Access denied to new unit',
          });
        }
      }
    }

    const spec = await prisma.spec.update({
      where: { id: req.params.id },
      data,
    });

    res.json({
      success: true,
      data: spec,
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
      error: 'Failed to update spec',
    });
  }
});

// Delete spec (Org Admin or Unit Admin)
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Check access
    const spec = await prisma.spec.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!spec) {
      return res.status(404).json({
        success: false,
        error: 'Spec not found',
      });
    }

    // Shared specs can be deleted by org admins, unit specs need unit access
    if (spec.unitId) {
      const hasAccess = await hasUnitAccess(req.userId!, spec.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          error: 'Access denied',
        });
      }
    } else {
      // Shared spec - only org admin can delete
      const user = await prisma.user.findUnique({
        where: { id: req.userId },
        include: { units: true },
      });
      const isOrgAdmin = user?.units.some(uu => uu.role === 'ORG_ADMIN');
      if (!isOrgAdmin) {
        return res.status(403).json({
          success: false,
          error: 'Only organization administrators can delete shared specs',
        });
      }
    }

    await prisma.spec.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Spec deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete spec',
    });
  }
});

export default router;

