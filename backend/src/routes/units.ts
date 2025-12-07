import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticateToken, requireRole, AuthRequest, hasUnitAccess } from '../middleware/auth';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const createUnitSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

const updateUnitSchema = createUnitSchema.partial();

// Get all units (Org Admin sees all, others see only their assigned units)
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      include: {
        units: {
          include: {
            unit: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    // Check if user is org admin
    const isOrgAdmin = user.units.some(uu => uu.role === 'ORG_ADMIN');

    let units;
    if (isOrgAdmin) {
      // Org admin sees all units
      units = await prisma.unit.findMany({
        include: {
          _count: {
            select: {
              users: true,
              inspectionPlans: true,
              inspections: true,
            },
          },
        },
        orderBy: { name: 'asc' },
      });
    } else {
      // Others see only their assigned units
      units = await prisma.unit.findMany({
        where: {
          users: {
            some: {
              userId: req.userId,
            },
          },
        },
        include: {
          _count: {
            select: {
              users: true,
              inspectionPlans: true,
              inspections: true,
            },
          },
        },
        orderBy: { name: 'asc' },
      });
    }

    res.json({
      success: true,
      data: units,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch units',
    });
  }
});

// Get unit by ID
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const unit = await prisma.unit.findUnique({
      where: { id: req.params.id },
      include: {
        users: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            users: true,
            inspectionPlans: true,
            inspections: true,
          },
        },
      },
    });

    if (!unit) {
      return res.status(404).json({
        success: false,
        error: 'Unit not found',
      });
    }

    // Check access
    const hasAccess = await hasUnitAccess(req.userId!, req.params.id);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    res.json({
      success: true,
      data: unit,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch unit',
    });
  }
});

// Create unit (Org Admin only)
router.post('/', requireRole('ORG_ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const data = createUnitSchema.parse(req.body);

    const unit = await prisma.unit.create({
      data: {
        name: data.name,
        description: data.description,
      },
    });

    res.status(201).json({
      success: true,
      data: unit,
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
      error: 'Failed to create unit',
    });
  }
});

// Update unit (Org Admin or Unit Admin of that unit)
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const hasAccess = await checkUnitAccess(req.userId!, req.params.id, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const data = updateUnitSchema.parse(req.body);

    const unit = await prisma.unit.update({
      where: { id: req.params.id },
      data,
    });

    res.json({
      success: true,
      data: unit,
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
      error: 'Failed to update unit',
    });
  }
});

// Delete unit (Org Admin only)
router.delete('/:id', requireRole('ORG_ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    await prisma.unit.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Unit deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete unit',
    });
  }
});

// Assign user to unit (Org Admin or Unit Admin)
router.post('/:id/users', async (req: AuthRequest, res: Response) => {
  try {
    const { userId, role } = z.object({
      userId: z.string(),
      role: z.enum(['ORG_ADMIN', 'UNIT_ADMIN', 'INSPECTOR', 'VIEWER']),
    }).parse(req.body);

    const hasAccess = await checkUnitAccess(req.userId!, req.params.id, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    const userUnit = await prisma.userUnit.upsert({
      where: {
        userId_unitId: {
          userId,
          unitId: req.params.id,
        },
      },
      update: {
        role,
      },
      create: {
        userId,
        unitId: req.params.id,
        role,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        unit: true,
      },
    });

    res.status(201).json({
      success: true,
      data: userUnit,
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
      error: 'Failed to assign user to unit',
    });
  }
});

// Remove user from unit
router.delete('/:id/users/:userId', async (req: AuthRequest, res: Response) => {
  try {
    const hasAccess = await checkUnitAccess(req.userId!, req.params.id, ['ORG_ADMIN', 'UNIT_ADMIN']);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }

    await prisma.userUnit.delete({
      where: {
        userId_unitId: {
          userId: req.params.userId,
          unitId: req.params.id,
        },
      },
    });

    res.json({
      success: true,
      message: 'User removed from unit',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to remove user from unit',
    });
  }
});

export default router;

