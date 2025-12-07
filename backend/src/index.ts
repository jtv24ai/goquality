import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

// Load environment variables
dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
import authRoutes from './routes/auth';
import inspectionRoutes from './routes/inspections';
import inspectionPlanRoutes from './routes/inspectionPlans';
import lookupRoutes from './routes/lookups';
import specRoutes from './routes/specs';
import labelScanRoutes from './routes/labelScan';
import photoRoutes from './routes/photos';
import datasetIngestionRoutes from './routes/datasetIngestion';
import publicApiRoutes from './routes/publicApi';
import unitRoutes from './routes/units';
import translationRoutes from './routes/translation';
import analyticsRoutes from './routes/analytics';
import pacaRoutes from './routes/paca';
import pacaComplianceRoutes from './routes/pacaCompliance';
import agentRoutes from './routes/agents';
import usdaDefectRoutes from './routes/usdaDefects';
import commoditySpecificationRoutes from './routes/commoditySpecifications';
import { handleClerkWebhook } from './middleware/clerkAuth';

app.use('/api/auth', authRoutes);
app.use('/api/inspections', inspectionRoutes);
app.use('/api/inspection-plans', inspectionPlanRoutes);
app.use('/api/lookups', lookupRoutes);
app.use('/api/specs', specRoutes);
app.use('/api/label-scan', labelScanRoutes);
app.use('/api/photos', photoRoutes);
app.use('/api/dataset-ingestion', datasetIngestionRoutes);
app.use('/api/units', unitRoutes);
app.use('/api/translation', translationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/paca', pacaRoutes);
app.use('/api/paca-compliance', pacaComplianceRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/usda-defects', usdaDefectRoutes);
app.use('/api/commodity-specifications', commoditySpecificationRoutes);
// Clerk webhook (no auth required, uses Clerk webhook secret)
app.post('/api/webhooks/clerk', express.raw({ type: 'application/json' }), handleClerkWebhook);
// Public API (no auth required, uses API keys)
app.use('/api/public', publicApiRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error',
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

export { app, prisma };

