import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authenticateToken, AuthRequest, getAccessibleUnitIds, requireRole } from '../middleware/auth';
import { UnitRole } from '@prisma/client';
import { prisma } from '../index';
import {
  populateUSDADefects,
  getUSDADefectsForCommodity,
  researchUSDADefects,
} from '../services/ai/usdaDefectService';
import { getAllFreshProduceDefects, getDefectsForCommodity } from '../services/freshProduceDefects';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

/**
 * Research USDA defects for a commodity (does not save to database)
 * GET /api/usda-defects/research/:commodity
 */
router.get('/research/:commodity', async (req: AuthRequest, res: Response) => {
  try {
    const { commodity } = req.params;

    const usdaData = await researchUSDADefects(commodity);

    if (!usdaData) {
      return res.status(404).json({
        success: false,
        error: `Could not research USDA defects for ${commodity}`,
      });
    }

    res.json({
      success: true,
      data: usdaData,
    });
  } catch (error: any) {
    console.error('Error researching USDA defects:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to research USDA defects',
    });
  }
});

/**
 * Auto-populate USDA defects for a commodity into the database
 * POST /api/usda-defects/populate
 * Body: { commodity: string, unitId: string }
 */
router.post('/populate', async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      commodity: z.string().min(1),
      unitId: z.string().min(1),
    });

    const data = schema.parse(req.body);

    // Check unit access
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    if (!accessibleUnitIds.includes(data.unitId)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    const result = await populateUSDADefects(data.commodity, data.unitId);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    console.error('Error populating USDA defects:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to populate USDA defects',
    });
  }
});

/**
 * Get USDA defects for a commodity (from database)
 * GET /api/usda-defects/commodity/:commodity?unitId=xxx
 */
router.get('/commodity/:commodity', async (req: AuthRequest, res: Response) => {
  try {
    const { commodity } = req.params;
    const { unitId } = req.query;

    if (!unitId || typeof unitId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'unitId query parameter is required',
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

    const defects = await getUSDADefectsForCommodity(commodity, unitId);

    res.json({
      success: true,
      data: defects,
    });
  } catch (error: any) {
    console.error('Error fetching USDA defects:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch USDA defects',
    });
  }
});

/**
 * Get all available fresh produce defects (for adding to specifications)
 * GET /api/usda-defects/available?commodity=Broccoli
 */
router.get('/available', async (req: AuthRequest, res: Response) => {
  try {
    const { commodity } = req.query;
    
    let defects;
    if (commodity && typeof commodity === 'string') {
      defects = getDefectsForCommodity(commodity);
    } else {
      defects = getAllFreshProduceDefects();
    }

    res.json({
      success: true,
      data: defects,
    });
  } catch (error: any) {
    console.error('Error fetching available defects:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch available defects',
    });
  }
});

/**
 * Create a new defect (user-added)
 * POST /api/usda-defects/create
 * Body: { name, group, description, severity, commodity, unitId, code?, inspection_notes? }
 */
router.post('/create', requireRole(UnitRole.UNIT_ADMIN, UnitRole.ORG_ADMIN), async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().min(1),
      group: z.string().min(1),
      description: z.string().optional(),
      severity: z.enum(['serious', 'non-serious', 'minor']),
      commodity: z.string().min(1),
      unitId: z.string().min(1),
      code: z.string().optional(),
      inspection_notes: z.string().optional(),
    });

    const data = schema.parse(req.body);

    // Check unit access
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    if (!accessibleUnitIds.includes(data.unitId)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this unit',
      });
    }

    // Find or create defect group
    let defectGroup = await prisma.defectGroup.findFirst({
      where: {
        name: data.group,
        unitId: data.unitId,
      },
    });

    if (!defectGroup) {
      defectGroup = await prisma.defectGroup.create({
        data: {
          name: data.group,
          description: `${data.group} defects`,
          unitId: data.unitId,
        },
      });
    }

    // Check if defect already exists
    const existingDefect = await prisma.defectType.findFirst({
      where: {
        name: data.name,
        commodity: data.commodity,
        unitId: data.unitId,
      },
    });

    if (existingDefect) {
      return res.status(400).json({
        success: false,
        error: 'Defect with this name already exists for this commodity',
      });
    }

    // Create defect
    const metadata: any = {
      severity: data.severity,
      userCreated: true,
      createdAt: new Date().toISOString(),
    };

    if (data.code) {
      metadata.code = data.code;
    }
    if (data.inspection_notes) {
      metadata.inspection_notes = data.inspection_notes;
    }

    const defect = await prisma.defectType.create({
      data: {
        name: data.name,
        groupId: defectGroup.id,
        description: data.description || '',
        commodity: data.commodity,
        metadata: metadata,
        unitId: data.unitId,
      },
      include: {
        group: {
          select: {
            name: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: {
        id: defect.id,
        name: defect.name,
        group: defect.group?.name || data.group,
        severity: data.severity,
        description: defect.description,
        metadata: defect.metadata,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    console.error('Error creating defect:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create defect',
    });
  }
});

/**
 * Update a defect
 * PUT /api/usda-defects/:id
 * Body: { name?, group?, description?, severity?, code?, inspection_notes? }
 */
router.put('/:id', requireRole(UnitRole.UNIT_ADMIN, UnitRole.ORG_ADMIN), async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().min(1).optional(),
      group: z.string().min(1).optional(),
      description: z.string().optional(),
      severity: z.enum(['serious', 'non-serious', 'minor']).optional(),
      code: z.string().optional(),
      inspection_notes: z.string().optional(),
    });

    const data = schema.parse(req.body);

    // Get existing defect
    const existingDefect = await prisma.defectType.findUnique({
      where: { id: req.params.id },
      include: {
        group: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!existingDefect) {
      return res.status(404).json({
        success: false,
        error: 'Defect not found',
      });
    }

    // Check unit access
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    if (!accessibleUnitIds.includes(existingDefect.unitId)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this defect',
      });
    }

    // Update defect group if changed
    let defectGroup = existingDefect.group;
    if (data.group && data.group !== existingDefect.group?.name) {
      defectGroup = await prisma.defectGroup.findFirst({
        where: {
          name: data.group,
          unitId: existingDefect.unitId,
        },
      });

      if (!defectGroup) {
        defectGroup = await prisma.defectGroup.create({
          data: {
            name: data.group,
            description: `${data.group} defects`,
            unitId: existingDefect.unitId,
          },
        });
      }
    }

    // Update metadata
    const existingMetadata = (existingDefect.metadata as any) || {};
    const metadata: any = {
      ...existingMetadata,
    };

    if (data.severity !== undefined) {
      metadata.severity = data.severity;
    }
    if (data.code !== undefined) {
      metadata.code = data.code || null;
    }
    if (data.inspection_notes !== undefined) {
      metadata.inspection_notes = data.inspection_notes || null;
    }

    // Update defect
    const updated = await prisma.defectType.update({
      where: { id: req.params.id },
      data: {
        name: data.name || existingDefect.name,
        description: data.description !== undefined ? data.description : existingDefect.description,
        groupId: defectGroup?.id || existingDefect.groupId,
        metadata: metadata,
      },
      include: {
        group: {
          select: {
            name: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: {
        id: updated.id,
        name: updated.name,
        group: updated.group?.name || '',
        severity: metadata.severity || existingMetadata.severity || 'non-serious',
        description: updated.description,
        metadata: updated.metadata,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    console.error('Error updating defect:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update defect',
    });
  }
});

/**
 * Delete a defect
 * DELETE /api/usda-defects/:id
 */
router.delete('/:id', requireRole(UnitRole.UNIT_ADMIN, UnitRole.ORG_ADMIN), async (req: AuthRequest, res: Response) => {
  try {
    const existingDefect = await prisma.defectType.findUnique({
      where: { id: req.params.id },
      select: { unitId: true },
    });

    if (!existingDefect) {
      return res.status(404).json({
        success: false,
        error: 'Defect not found',
      });
    }

    // Check unit access
    const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
    if (!accessibleUnitIds.includes(existingDefect.unitId)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied to this defect',
      });
    }

    await prisma.defectType.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Defect deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting defect:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete defect',
    });
  }
});

export default router;

