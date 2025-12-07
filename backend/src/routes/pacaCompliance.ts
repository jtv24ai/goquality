import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { calculatePACACompliance } from '../services/pacaComplianceService';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const complianceRequestSchema = z.object({
  commodity: z.string().min(1),
  deliveryDay: z.number().min(1).max(5),
  totalQuantity: z.number().min(0),
  defects: z.array(
    z.object({
      defectType: z.string(),
      defectGroup: z.string(),
      quantity: z.number().min(0),
    })
  ),
});

// Calculate PACA compliance
router.post('/calculate', async (req: AuthRequest, res: Response) => {
  try {
    const data = complianceRequestSchema.parse(req.body);

    const compliance = calculatePACACompliance(data.commodity, {
      totalQuantity: data.totalQuantity,
      deliveryDay: data.deliveryDay,
      defects: data.defects,
    });

    if (!compliance) {
      return res.status(404).json({
        success: false,
        error: `PACA guidelines not found for commodity "${data.commodity}" or delivery day ${data.deliveryDay}`,
      });
    }

    res.json({
      success: true,
      data: compliance,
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
      error: 'Failed to calculate PACA compliance',
    });
  }
});

export default router;



