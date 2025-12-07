import { Router, Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth';
import { ingestDataset } from '../services/ai/datasetIngestionService';
import { parse } from 'csv-parse/sync';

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
router.use(requireRole('ADMIN'));

const ingestionSchema = z.object({
  lookupType: z.string().min(1),
});

/**
 * Ingest dataset from CSV/Excel
 * POST /api/dataset-ingestion
 */
router.post('/', upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const { lookupType } = ingestionSchema.parse(req.body);

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'File is required',
      });
    }

    // Parse CSV
    const fileContent = req.file.buffer.toString('utf-8');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
    });

    // Ingest dataset
    const result = await ingestDataset(records, lookupType);

    res.json({
      success: true,
      data: result,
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
      error: 'Failed to ingest dataset',
    });
  }
});

export default router;

