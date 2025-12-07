import { Router, Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { mapLabelToInspection } from '../services/ai/mapperAgent';
import { buildCommodityProfile } from '../services/ai/usdaInspectorAgent';
import { performQCInspection } from '../services/ai/qcAgent';
import { populateUSDADefects } from '../services/ai/usdaDefectService';
import { getAccessibleUnitIds } from '../middleware/auth';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

// Configure multer for image uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

/**
 * Mapper Agent: Map PO/load information from label images to inspection fields
 * POST /api/agents/mapper
 * Body: { planId: string, image?: File, barcode?: string }
 */
router.post(
  '/mapper',
  upload.single('image'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { planId, barcode } = req.body;

      if (!planId) {
        return res.status(400).json({
          success: false,
          error: 'planId is required',
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'Image file is required',
        });
      }

      const imageBase64 = req.file.buffer.toString('base64');

      const result = await mapLabelToInspection(
        imageBase64,
        planId,
        barcode
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      console.error('Error in mapper agent:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to map label to inspection',
      });
    }
  }
);

/**
 * USDA Inspector Agent: Build commodity profile with PACA standards
 * POST /api/agents/usda-inspector
 * Body: { commodity: string, shipmentDate: string (ISO), currentDate?: string (ISO), currentTemperature?: number, unitId?: string, includeDefects?: boolean }
 */
router.post('/usda-inspector', async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      commodity: z.string().min(1),
      shipmentDate: z.string(), // ISO date string
      currentDate: z.string().optional(), // ISO date string
      currentTemperature: z.number().optional(),
      unitId: z.string().optional(),
      includeDefects: z.boolean().optional().default(false),
    });

    const data = schema.parse(req.body);

    const shipmentDate = new Date(data.shipmentDate);
    const currentDate = data.currentDate
      ? new Date(data.currentDate)
      : new Date();

    // If unitId provided, check access
    if (data.unitId) {
      const accessibleUnitIds = await getAccessibleUnitIds(req.userId!);
      if (!accessibleUnitIds.includes(data.unitId)) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this unit',
        });
      }
    }

    const profile = await buildCommodityProfile(
      data.commodity,
      shipmentDate,
      currentDate,
      data.currentTemperature,
      data.unitId,
      data.includeDefects
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: `No PACA guidelines found for commodity: ${data.commodity}`,
      });
    }

    res.json({
      success: true,
      data: profile,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    console.error('Error in USDA inspector agent:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to build commodity profile',
    });
  }
});

/**
 * USDA Inspector Agent: Auto-populate defects for a commodity
 * POST /api/agents/usda-inspector/populate-defects
 * Body: { commodity: string, unitId: string }
 */
router.post('/usda-inspector/populate-defects', async (req: AuthRequest, res: Response) => {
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
 * QC Agent: Perform quality control inspection with statistical sampling
 * POST /api/agents/qc
 * Body: { images: string[] (base64), commodity: string, totalQuantity: number, sampleSize?: number }
 */
router.post('/qc', async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      images: z.array(z.string()).min(1),
      commodity: z.string().min(1),
      totalQuantity: z.number().int().min(1),
      sampleSize: z.number().int().min(1).optional(),
    });

    const data = schema.parse(req.body);

    const result = await performQCInspection(
      data.images,
      data.commodity,
      data.totalQuantity,
      data.sampleSize
    );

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
    console.error('Error in QC agent:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to perform QC inspection',
    });
  }
});

/**
 * QC Agent: Upload images and perform QC inspection
 * POST /api/agents/qc/upload
 * Body: { commodity: string, totalQuantity: number, sampleSize?: number, images: File[] }
 */
router.post(
  '/qc/upload',
  upload.array('images', 20), // Max 20 images
  async (req: AuthRequest, res: Response) => {
    try {
      const { commodity, totalQuantity, sampleSize } = req.body;

      if (!commodity || !totalQuantity) {
        return res.status(400).json({
          success: false,
          error: 'commodity and totalQuantity are required',
        });
      }

      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'At least one image is required',
        });
      }

      const images = files.map(file => file.buffer.toString('base64'));

      const result = await performQCInspection(
        images,
        commodity,
        parseInt(totalQuantity),
        sampleSize ? parseInt(sampleSize) : undefined
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      console.error('Error in QC agent upload:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to perform QC inspection',
      });
    }
  }
);

export default router;

