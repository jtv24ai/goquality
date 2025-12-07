# Database Migration Guide - Multi-Unit Structure

## Overview

This migration adds the multi-unit structure to the database. All existing data will need to be assigned to units.

## Step 1: Run Prisma Migration

```bash
cd backend
npx prisma migrate dev --name add_multi_unit_structure
```

This will:
- Create `Unit` model
- Create `UserUnit` model (many-to-many relationship)
- Add `unitId` to all data models
- Remove `role` field from `User` model (roles are now in `UserUnit`)

## Step 2: Create Default Unit

After migration, you'll need to create at least one unit and assign users to it.

### Option A: Using Prisma Studio

```bash
npx prisma studio
```

1. Create a Unit record
2. Create UserUnit records linking users to the unit

### Option B: Using API (after creating first org admin)

1. Register a user (this creates user without role)
2. Manually create a unit in database
3. Manually create UserUnit with ORG_ADMIN role
4. Login and use API to create more units

### Option C: Using SQL Script

```sql
-- Create default unit
INSERT INTO "Unit" (id, name, description, "createdAt", "updatedAt")
VALUES (gen_random_uuid(), 'Default Unit', 'Default unit for existing data', NOW(), NOW());

-- Get the unit ID (replace with actual ID)
-- Assign all existing users to default unit as INSPECTOR
INSERT INTO "UserUnit" (id, "userId", "unitId", role, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  u.id,
  '<unit-id>',
  'INSPECTOR',
  NOW(),
  NOW()
FROM "User" u;

-- Assign one user as ORG_ADMIN (replace user-id)
UPDATE "UserUnit"
SET role = 'ORG_ADMIN'
WHERE "userId" = '<user-id>' AND "unitId" = '<unit-id>';

-- Assign all existing data to default unit
UPDATE "InspectionPlan" SET "unitId" = '<unit-id>';
UPDATE "Inspection" SET "unitId" = '<unit-id>';
UPDATE "Lookup" SET "unitId" = '<unit-id>';
UPDATE "Spec" SET "unitId" = '<unit-id>' WHERE "unitId" IS NULL; -- Optional: make specs unit-specific
UPDATE "DefectType" SET "unitId" = '<unit-id>';
UPDATE "DefectGroup" SET "unitId" = '<unit-id>';
UPDATE "BarcodeMapping" SET "unitId" = '<unit-id>';
```

## Step 3: Update Application Code

After migration:
1. Restart backend server
2. Users will need to login again (JWT tokens may need refresh)
3. All API calls will now filter by unit

## Important Notes

- **Existing Users**: Will need to be assigned to units via UserUnit table
- **Existing Data**: Should be assigned to a default unit
- **JWT Tokens**: Old tokens won't have unit info - users should re-login
- **Public API**: Will continue to work, inspections will be associated with plan's unit

## Rollback

If you need to rollback:

```bash
npx prisma migrate resolve --rolled-back add_multi_unit_structure
```

Then manually remove unit-related fields from models if needed.

