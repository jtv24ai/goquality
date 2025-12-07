import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { prisma } from '../index';
import { countItemsInImage } from '../services/ai/countingService';

const router = Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

// Apply auth to all routes
router.use(authenticateToken);

/**
 * Upload photo for inspection
 * POST /api/photos
 */
router.post('/', upload.single('photo'), async (req: AuthRequest, res: Response) => {
  try {
    const { inspectionId } = req.body;

    if (!inspectionId) {
      return res.status(400).json({
        success: false,
        error: 'Inspection ID is required',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Photo file is required',
      });
    }

    // TODO: Upload to S3 or similar storage
    // For now, we'll just store the file info
    // In production, upload to S3 and get URL
    const imageBase64 = req.file.buffer.toString('base64');
    const photoUrl = `data:${req.file.mimetype};base64,${imageBase64}`; // Temporary

    const photo = await prisma.photo.create({
      data: {
        inspectionId,
        url: photoUrl,
      },
    });

    res.status(201).json({
      success: true,
      data: photo,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to upload photo',
    });
  }
});

/**
 * Count items in photo
 * POST /api/photos/:id/count
 */
router.post('/:id/count', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { itemDescription } = req.body;

    const photo = await prisma.photo.findUnique({
      where: { id },
    });

    if (!photo) {
      return res.status(404).json({
        success: false,
        error: 'Photo not found',
      });
    }

    // Extract base64 from data URL if needed
    let imageBase64 = photo.url;
    if (photo.url.startsWith('data:')) {
      imageBase64 = photo.url.split(',')[1];
    }

    const countResult = await countItemsInImage(imageBase64, itemDescription);

    res.json({
      success: true,
      data: countResult,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to count items in photo',
    });
  }
});

export default router;

