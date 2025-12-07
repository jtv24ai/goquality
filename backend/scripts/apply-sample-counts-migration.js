const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  try {
    // Check if columns already exist
    const result = await prisma.$executeRaw`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'InspectionPlan' AND column_name = 'pieceSamples'
        ) THEN
          ALTER TABLE "InspectionPlan" ADD COLUMN "pieceSamples" INTEGER;
        END IF;
        
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'InspectionPlan' AND column_name = 'cartonSamples'
        ) THEN
          ALTER TABLE "InspectionPlan" ADD COLUMN "cartonSamples" INTEGER;
        END IF;
      END $$;
    `;
    
    console.log('Migration applied successfully');
  } catch (error) {
    console.error('Error applying migration:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();



