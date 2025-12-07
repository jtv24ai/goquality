import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';

const router = Router();

const createInspectionSchema = z.object({
  values: z.array(z.object({
    fieldName: z.string(), // Use field name (spec name) instead of fieldId
    value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  })),
});

/**
 * Public API endpoint for submitting inspections
 * POST /api/public/inspections
 * Header: X-API-Key: <inspection-plan-api-key>
 */
router.post('/inspections', async (req: Request, res: Response) => {
  try {
    const apiKey = req.headers['x-api-key'] as string;

    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: 'API key required. Provide X-API-Key header.',
      });
    }

    // Find inspection plan by API key
    const plan = await prisma.inspectionPlan.findUnique({
      where: { apiKey },
      include: {
        fields: {
          include: {
            spec: true,
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!plan) {
      return res.status(401).json({
        success: false,
        error: 'Invalid API key',
      });
    }

    // Parse request body
    const data = createInspectionSchema.parse(req.body);

    // Map field names (spec names) to field IDs
    const fieldMap = new Map(
      plan.fields.map(field => [field.spec.name.toLowerCase().trim(), field.id])
    );

    // Create inspection values
    const values = data.values.map(val => {
      const fieldId = fieldMap.get(val.fieldName.toLowerCase().trim());
      if (!fieldId) {
        throw new Error(`Field "${val.fieldName}" not found in inspection plan "${plan.name}". Available fields: ${plan.fields.map(f => f.spec.name).join(', ')}`);
      }
      return {
        fieldId,
        value: val.value !== null ? JSON.stringify(val.value) : null,
      };
    });

    // Create inspection (associated with plan's unit)
    const inspection = await prisma.inspection.create({
      data: {
        planId: plan.id,
        unitId: plan.unitId,
        values: {
          create: values,
        },
      },
      include: {
        plan: {
          select: {
            id: true,
            name: true,
          },
        },
        values: {
          include: {
            field: {
              include: {
                spec: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      data: {
        id: inspection.id,
        planName: plan.name,
        createdAt: inspection.createdAt,
        values: inspection.values.map(v => ({
          fieldName: v.field.spec.name,
          value: v.value ? JSON.parse(v.value) : null,
        })),
      },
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
      error: error instanceof Error ? error.message : 'Failed to create inspection',
    });
  }
});

/**
 * Get API information for a plan (requires authentication)
 * GET /api/public/api-key/:planId
 */
router.get('/api-key/:planId', async (req: Request, res: Response) => {
  try {
    const plan = await prisma.inspectionPlan.findUnique({
      where: { id: req.params.planId },
      select: { apiKey: true, name: true },
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        error: 'Inspection plan not found',
      });
    }

    res.json({
      success: true,
      data: {
        apiKey: plan.apiKey,
        planName: plan.name,
        apiUrl: `${req.protocol}://${req.get('host')}/api/public/inspections`,
        example: {
          method: 'POST',
          url: `${req.protocol}://${req.get('host')}/api/public/inspections`,
          headers: {
            'X-API-Key': plan.apiKey,
            'Content-Type': 'application/json',
          },
          body: {
            values: [
              { fieldName: 'Temperature', value: 35.5 },
              { fieldName: 'Count', value: 100 },
            ],
          },
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get API key',
    });
  }
});

export default router;

