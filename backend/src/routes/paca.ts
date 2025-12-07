import { Router, Request, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import {
  getAllCommodities,
  getCommodityGuidelines,
  getDeliveryDayGuidelines,
  getDefectTolerances,
  hasCommodity,
} from '../services/pacaService';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

// Get all available commodities
router.get('/commodities', async (req: Request, res: Response) => {
  try {
    const commodities = getAllCommodities();
    res.json({
      success: true,
      data: commodities,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch commodities',
    });
  }
});

// Get full guidelines for a commodity
router.get('/commodity/:name', async (req: Request, res: Response) => {
  try {
    const { name } = req.params;
    const guidelines = getCommodityGuidelines(name);

    if (!guidelines) {
      return res.status(404).json({
        success: false,
        error: `Commodity "${name}" not found in PACA guidelines`,
      });
    }

    res.json({
      success: true,
      data: guidelines,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch commodity guidelines',
    });
  }
});

// Get guidelines for a specific delivery day
router.get('/commodity/:name/day/:day', async (req: Request, res: Response) => {
  try {
    const { name, day } = req.params;
    const dayNumber = parseInt(day, 10);

    if (isNaN(dayNumber) || dayNumber < 1 || dayNumber > 5) {
      return res.status(400).json({
        success: false,
        error: 'Delivery day must be between 1 and 5',
      });
    }

    const dayGuidelines = getDeliveryDayGuidelines(name, dayNumber);

    if (!dayGuidelines) {
      return res.status(404).json({
        success: false,
        error: `Guidelines not found for ${name} on day ${dayNumber}`,
      });
    }

    res.json({
      success: true,
      data: dayGuidelines,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch delivery day guidelines',
    });
  }
});

// Get defect tolerances for a commodity and day
router.get('/commodity/:name/tolerances/:day', async (req: Request, res: Response) => {
  try {
    const { name, day } = req.params;
    const dayNumber = parseInt(day, 10);

    if (isNaN(dayNumber) || dayNumber < 1 || dayNumber > 5) {
      return res.status(400).json({
        success: false,
        error: 'Delivery day must be between 1 and 5',
      });
    }

    const tolerances = getDefectTolerances(name, dayNumber);

    if (!tolerances) {
      return res.status(404).json({
        success: false,
        error: `Tolerances not found for ${name} on day ${dayNumber}`,
      });
    }

    res.json({
      success: true,
      data: tolerances,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch defect tolerances',
    });
  }
});

// Check if commodity exists
router.get('/commodity/:name/exists', async (req: Request, res: Response) => {
  try {
    const { name } = req.params;
    const exists = hasCommodity(name);

    res.json({
      success: true,
      data: { exists },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to check commodity',
    });
  }
});

export default router;



