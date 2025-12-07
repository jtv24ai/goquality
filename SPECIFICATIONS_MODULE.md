# Commodity Specifications Module

## Overview

The Commodity Specifications module allows users to pre-load USDA guidelines, defect information, and other specifications for each commodity, organized by Control Point. This enables faster inspection plan creation by automatically loading pre-configured data.

## Features

### 1. Specification Management
- **Create Specifications**: Pre-configure USDA data and defects for commodity + control point combinations
- **Edit Specifications**: Update existing specifications
- **Copy Between Control Points**: Duplicate a specification to other control points (e.g., copy "Receiving" spec to "PackLine", "ColdStorage", etc.)
- **Delete Specifications**: Remove specifications when no longer needed

### 2. Auto-Loading
- **Inspection Plan Builder Integration**: When creating an inspection plan, if a specification exists for the selected commodity and control point, it automatically loads:
  - USDA Grade Standard
  - Optimum Transit Temperature
  - Pre-selected defects
  - PACA Guidelines

### 3. Data Structure
Each specification contains:
- **Commodity**: The produce type (e.g., "Broccoli", "Carrots")
- **Control Point**: Where inspection occurs (Field, Receiving, PackLine, ColdStorage, Shipping)
- **USDA Data**: US Grade Standard, Optimum Transit Temperature
- **PACA Guidelines**: Full PACA guidelines stored as JSON
- **Defects**: Array of defect IDs that should be included
- **Metadata**: Additional flexible data storage

## Database Schema

```prisma
model CommoditySpecification {
  id                 String       @id @default(uuid())
  commodity          String
  controlPoint       ControlPoint
  unitId             String
  usGradeStandard    String?
  optimumTransitTemp Float?
  description        String?
  pacaGuidelines     Json?
  defectIds          String[]
  metadata           Json?
  createdAt          DateTime     @default(now())
  updatedAt          DateTime     @updatedAt
  createdBy          String?

  unit               Unit         @relation(fields: [unitId], references: [id], onDelete: Cascade)

  @@unique([commodity, controlPoint, unitId])
  @@index([unitId])
  @@index([commodity])
  @@index([controlPoint])
  @@index([commodity, controlPoint])
}
```

## API Endpoints

### GET `/api/commodity-specifications`
List all specifications (with optional filters for commodity, controlPoint, unitId)

### GET `/api/commodity-specifications/:id`
Get specification by ID

### GET `/api/commodity-specifications/commodity/:commodity/control-point/:controlPoint?unitId=xxx`
Get specification by commodity and control point

### POST `/api/commodity-specifications`
Create new specification
- Auto-loads PACA guidelines if not provided
- Auto-populates defects if not provided

### PUT `/api/commodity-specifications/:id`
Update existing specification

### POST `/api/commodity-specifications/:id/copy`
Copy specification to other control points
- Body: `{ targetControlPoints: string[] }`
- Creates new specifications or updates existing ones

### DELETE `/api/commodity-specifications/:id`
Delete specification

## Frontend Pages

### `/specifications`
List page showing all specifications grouped by commodity, with filters

### `/specifications/new`
Create new specification page

### `/specifications/[id]`
Edit specification page with:
- Commodity selector (auto-loads USDA defects)
- Control point selector
- USDA data fields
- Defect selector
- Copy to other control points functionality

## Integration with Inspection Plan Builder

When creating/editing an inspection plan:
1. User selects commodity → USDA defects are auto-populated
2. User selects control point → If a specification exists, it auto-loads:
   - USDA Grade Standard
   - Optimum Transit Temperature
   - Pre-selected defects (creates fields automatically)
3. User can still manually adjust fields and defects

## Usage Workflow

### Creating a Specification
1. Navigate to Specifications page
2. Click "New Specification"
3. Select commodity (auto-loads USDA defects)
4. Select control point
5. Review/update USDA data (auto-filled from PACA)
6. Select defects to include
7. Save

### Copying to Other Control Points
1. Open an existing specification
2. Click "Copy to Other Control Points"
3. Select target control points
4. Confirm → Creates/updates specifications for selected control points

### Using in Inspection Plans
1. Create new inspection plan
2. Select commodity → Defects auto-populate
3. Select control point → If specification exists, data auto-loads
4. Adjust as needed
5. Save plan

## Database Migration

To create the database table, run:

```sql
CREATE TABLE IF NOT EXISTS "CommoditySpecification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "commodity" TEXT NOT NULL,
    "controlPoint" "ControlPoint" NOT NULL,
    "unitId" TEXT NOT NULL,
    "usGradeStandard" TEXT,
    "optimumTransitTemp" DOUBLE PRECISION,
    "description" TEXT,
    "pacaGuidelines" JSONB,
    "defectIds" TEXT[],
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    CONSTRAINT "CommoditySpecification_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CommoditySpecification_commodity_controlPoint_unitId_key" 
    ON "CommoditySpecification"("commodity", "controlPoint", "unitId");

CREATE INDEX IF NOT EXISTS "CommoditySpecification_unitId_idx" ON "CommoditySpecification"("unitId");
CREATE INDEX IF NOT EXISTS "CommoditySpecification_commodity_idx" ON "CommoditySpecification"("commodity");
CREATE INDEX IF NOT EXISTS "CommoditySpecification_controlPoint_idx" ON "CommoditySpecification"("controlPoint");
CREATE INDEX IF NOT EXISTS "CommoditySpecification_commodity_controlPoint_idx" ON "CommoditySpecification"("commodity", "controlPoint");
```

Or use Prisma:
```bash
cd backend
npx prisma db push
```

## Benefits

1. **Time Savings**: Pre-configure specifications once, reuse across multiple inspection plans
2. **Consistency**: Ensure all inspection plans for a commodity/control point use the same standards
3. **Flexibility**: Different control points can have different specifications for the same commodity
4. **Efficiency**: Auto-loading reduces manual data entry when creating inspection plans



