import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { extractTextFromLabel } from '../services/ai/labelOcrService';
import { parseLabelText, LabelParseResult } from '../services/ai/labelParsingService';
import { prisma } from '../index';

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
 * Scan label via barcode or image
 * POST /api/label-scan
 * Body: { barcode?: string, image?: File }
 */
router.post('/', upload.single('image'), async (req: AuthRequest, res: Response) => {
  try {
    const { barcode } = req.body;
    let extractedText = '';
    let parseResult: LabelParseResult | null = null;

    // If barcode provided, try to get data from mapping
    if (barcode) {
      const barcodeMapping = await prisma.barcodeMapping.findUnique({
        where: { barcode },
      });

      if (barcodeMapping) {
        return res.json({
          success: true,
          data: {
            barcode,
            parsedData: barcodeMapping.data,
            confidence: 1.0,
            source: 'barcode_mapping',
          },
        });
      }
    }

    // If image provided, extract text and parse
    if (req.file) {
      const imageBase64 = req.file.buffer.toString('base64');
      
      // Extract text from image
      extractedText = await extractTextFromLabel(imageBase64);

      // Parse extracted text
      parseResult = await parseLabelText(extractedText, barcode);
    } else if (barcode) {
      // If only barcode and no mapping found, return barcode
      return res.json({
        success: true,
        data: {
          barcode,
          parsedData: {},
          confidence: 0,
          source: 'barcode_only',
          message: 'Barcode scanned but no mapping found. Please capture label image for data extraction.',
        },
      });
    } else {
      return res.status(400).json({
        success: false,
        error: 'Either barcode or image is required',
      });
    }

    if (!parseResult) {
      return res.status(500).json({
        success: false,
        error: 'Failed to parse label',
      });
    }

    res.json({
      success: true,
      data: {
        barcode: barcode || undefined,
        extractedText: parseResult.rawText,
        parsedData: parseResult.parsedData,
        confidence: parseResult.confidence,
        source: 'ocr_parsing',
      },
    });
  } catch (error) {
    console.error('Error in label scan:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process label scan',
    });
  }
});

/**
 * Create or update barcode mapping
 * POST /api/label-scan/barcode-mapping
 */
router.post('/barcode-mapping', async (req: AuthRequest, res: Response) => {
  try {
    const { barcode, data } = req.body;

    if (!barcode || !data) {
      return res.status(400).json({
        success: false,
        error: 'Barcode and data are required',
      });
    }

    const mapping = await prisma.barcodeMapping.upsert({
      where: { barcode },
      update: { data },
      create: { barcode, data },
    });

    res.json({
      success: true,
      data: mapping,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to create barcode mapping',
    });
  }
});

export default router;

