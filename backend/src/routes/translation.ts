import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { translateText, translateBatch } from '../services/ai/translationService';
import crypto from 'crypto';

const router = Router();

// Apply auth to all routes
router.use(authenticateToken);

const translateSchema = z.object({
  text: z.string().optional(),
  texts: z.array(z.string()).optional(),
  targetLanguage: z.string().min(2).max(5),
  sourceLanguage: z.string().min(2).max(5).default('en'),
});

/**
 * Translate text or array of texts
 * POST /api/translation/translate
 */
router.post('/translate', async (req: AuthRequest, res: Response) => {
  try {
    const data = translateSchema.parse(req.body);

    // If no text provided, return empty
    if (!data.text && (!data.texts || data.texts.length === 0)) {
      return res.status(400).json({
        success: false,
        error: 'Either text or texts array is required',
      });
    }

    // If single text
    if (data.text) {
      // Check cache first
      const cacheKey = createCacheKey(data.text, data.sourceLanguage, data.targetLanguage);
      const cached = await prisma.translationCache.findUnique({
        where: {
          originalText_sourceLanguage_targetLanguage: {
            originalText: data.text,
            sourceLanguage: data.sourceLanguage,
            targetLanguage: data.targetLanguage,
          },
        },
      });

      if (cached) {
        return res.json({
          success: true,
          data: {
            text: cached.translatedText,
            cached: true,
          },
        });
      }

      // Translate using AI
      const translatedText = await translateText(
        data.text,
        data.targetLanguage,
        data.sourceLanguage
      );

      // Cache the translation
      try {
        await prisma.translationCache.create({
          data: {
            originalText: data.text,
            translatedText,
            sourceLanguage: data.sourceLanguage,
            targetLanguage: data.targetLanguage,
          },
        });
      } catch (error) {
        // Ignore cache errors (might be duplicate)
        console.error('Error caching translation:', error);
      }

      return res.json({
        success: true,
        data: {
          text: translatedText,
          cached: false,
        },
      });
    }

    // If array of texts
    if (data.texts && data.texts.length > 0) {
      // Check cache for all texts
      const cacheResults = await prisma.translationCache.findMany({
        where: {
          originalText: { in: data.texts },
          sourceLanguage: data.sourceLanguage,
          targetLanguage: data.targetLanguage,
        },
      });

      const cacheMap = new Map(
        cacheResults.map(c => [c.originalText, c.translatedText])
      );

      // Separate cached and uncached texts
      const uncachedTexts: string[] = [];
      const uncachedIndices: number[] = [];
      const results: string[] = [];

      data.texts.forEach((text, index) => {
        const cached = cacheMap.get(text);
        if (cached) {
          results[index] = cached;
        } else {
          uncachedTexts.push(text);
          uncachedIndices.push(index);
        }
      });

      // Translate uncached texts
      if (uncachedTexts.length > 0) {
        const translations = await translateBatch(
          uncachedTexts,
          data.targetLanguage,
          data.sourceLanguage
        );

        // Store in results array
        uncachedIndices.forEach((originalIndex, batchIndex) => {
          results[originalIndex] = translations[batchIndex];
        });

        // Cache new translations
        const cachePromises = uncachedTexts.map((text, index) =>
          prisma.translationCache.create({
            data: {
              originalText: text,
              translatedText: translations[index],
              sourceLanguage: data.sourceLanguage,
              targetLanguage: data.targetLanguage,
            },
          }).catch(() => {
            // Ignore duplicate errors
          })
        );

        await Promise.all(cachePromises);
      }

      return res.json({
        success: true,
        data: {
          texts: results,
          cached: uncachedTexts.length === 0,
        },
      });
    }

    res.status(400).json({
      success: false,
      error: 'Invalid request',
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
      error: 'Failed to translate',
    });
  }
});

/**
 * Clear translation cache (Admin only)
 * DELETE /api/translation/cache
 */
router.delete('/cache', async (req: AuthRequest, res: Response) => {
  try {
    const { targetLanguage, sourceLanguage } = req.query;

    const where: any = {};
    if (targetLanguage) where.targetLanguage = targetLanguage as string;
    if (sourceLanguage) where.sourceLanguage = sourceLanguage as string;

    await prisma.translationCache.deleteMany({ where });

    res.json({
      success: true,
      message: 'Translation cache cleared',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to clear cache',
    });
  }
});

function createCacheKey(text: string, sourceLang: string, targetLang: string): string {
  return `${sourceLang}_${targetLang}_${crypto.createHash('md5').update(text).digest('hex')}`;
}

export default router;

