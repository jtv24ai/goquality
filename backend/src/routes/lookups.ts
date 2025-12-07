import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticateToken, requireRole, AuthRequest, getAccessibleUnitIds, hasUnitAccess } from '../middleware/auth';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const createLookupSchema = z.object({
  type: z.string().min(1),
  name: z.string().min(1),
  code: z.string().optional(),
  metadata: z.record(z.any()).optional(),
  unitId: z.string(),
});

const updateLookupSchema = createLookupSchema.partial();

// Get all lookups or filter by type
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { type, unitId } = req.query;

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

    if (type) where.type = type as string;

    const lookups = await prisma.lookup.findMany({
      where,
      include: {
        unit: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    res.json({
      success: true,
      data: lookups,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch lookups',
    });
  }
});

// Get lookup by ID
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const lookup = await prisma.lookup.findUnique({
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

    if (!lookup) {
      return res.status(404).json({
        success: false,
        error: 'Lookup not found',
      });
    }

    // Check unit access
    const hasAccess = await hasUnitAccess(req.userId!, lookup.unitId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this lookup',
      });
    }

    res.json({
      success: true,
      data: lookup,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch lookup',
    });
  }
});

// Create lookup (Org Admin or Unit Admin)
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const data = createLookupSchema.parse(req.body);

    // Check unit access
    const hasAccess = await hasUnitAccess(req.userId!, data.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    const lookup = await prisma.lookup.create({
      data: {
        type: data.type,
        name: data.name,
        code: data.code,
        metadata: data.metadata || {},
        unitId: data.unitId,
      },
    });

    res.status(201).json({
      success: true,
      data: lookup,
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
      error: 'Failed to create lookup',
    });
  }
});

// Update lookup (Org Admin or Unit Admin)
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Check access to existing lookup
    const existingLookup = await prisma.lookup.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!existingLookup) {
      return res.status(404).json({
        success: false,
        error: 'Lookup not found',
      });
    }

    const hasAccess = await hasUnitAccess(req.userId!, existingLookup.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    // If unitId is being changed, check access to new unit
    const data = updateLookupSchema.parse(req.body);
    if (data.unitId && data.unitId !== existingLookup.unitId) {
      const hasNewUnitAccess = await hasUnitAccess(req.userId!, data.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
      if (!hasNewUnitAccess) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to new unit',
        });
      }
    }

    const lookup = await prisma.lookup.update({
      where: { id: req.params.id },
      data,
    });

    res.json({
      success: true,
      data: lookup,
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
      error: 'Failed to update lookup',
    });
  }
});

// Delete lookup (Org Admin or Unit Admin)
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    // Check access
    const lookup = await prisma.lookup.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!lookup) {
      return res.status(404).json({
        success: false,
        error: 'Lookup not found',
      });
    }

    const hasAccess = await hasUnitAccess(req.userId!, lookup.unitId, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    await prisma.lookup.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Lookup deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete lookup',
    });
  }
});

export default router;

