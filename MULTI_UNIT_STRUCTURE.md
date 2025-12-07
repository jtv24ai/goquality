# Multi-Unit Structure Documentation

## Overview

The GOQuality application now supports a multi-unit (formerly "brand") structure that provides complete data isolation between organizational units. Each unit operates independently with its own data, users, and configurations.

## Key Concepts

### Units
- **Units** are organizational divisions/brands that completely isolate data
- All data entered by users is associated with a specific unit
- Users can only see and access data from their assigned unit(s)

### User Roles

1. **ORG_ADMIN** (Organization Administrator)
   - Can see and manage ALL units and ALL data across the organization
   - Can create new units
   - Can assign users to any unit
   - Has full access to everything

2. **UNIT_ADMIN** (Unit Administrator)
   - Can manage users within their assigned unit only
   - Can manage all data (inspections, plans, lookups, specs) within their unit
   - Cannot see or access other units' data
   - Can assign users to their unit

3. **INSPECTOR**
   - Can create and view inspections within their assigned unit only
   - Cannot see other units' data
   - Cannot manage users or configurations

4. **VIEWER**
   - Can view data within their assigned unit only
   - Cannot create or modify data
   - Cannot see other units' data

### Data Isolation

All data is scoped to units:
- **Inspections**: Associated with a unit
- **Inspection Plans**: Belong to a unit
- **Lookups**: Unit-specific (customers, growers, facilities, etc.)
- **Specs**: Can be unit-specific or shared (null unitId = shared)
- **Defect Types/Groups**: Unit-specific
- **Barcode Mappings**: Unit-specific

## Database Schema Changes

### New Models

**Unit**
```prisma
model Unit {
  id          String   @id @default(uuid())
  name        String
  description String?
  // ... relationships to all data models
}
```

**UserUnit** (Many-to-Many)
```prisma
model UserUnit {
  id        String   @id @default(uuid())
  userId    String
  unitId    String
  role      UserRole // ORG_ADMIN, UNIT_ADMIN, INSPECTOR, VIEWER
  // ... relationships
}
```

### Updated Models

All data models now include `unitId`:
- `InspectionPlan.unitId` (required)
- `Inspection.unitId` (required)
- `Lookup.unitId` (required)
- `Spec.unitId` (optional - null = shared)
- `DefectType.unitId` (required)
- `DefectGroup.unitId` (required)
- `BarcodeMapping.unitId` (required)

## API Changes

### Authentication

The `/api/auth/me` endpoint now returns:
```json
{
  "success": true,
  "data": {
    "id": "user-id",
    "email": "user@example.com",
    "name": "User Name",
    "role": "UNIT_ADMIN", // Primary role
    "isOrgAdmin": false,
    "units": [
      {
        "unitId": "unit-id",
        "unitName": "Unit Name",
        "unitDescription": "Description",
        "role": "UNIT_ADMIN"
      }
    ]
  }
}
```

### Unit Management

**GET** `/api/units` - List accessible units
- Org Admins see all units
- Others see only their assigned units

**GET** `/api/units/:id` - Get unit details
- Includes user assignments

**POST** `/api/units` - Create unit (Org Admin only)
```json
{
  "name": "Unit Name",
  "description": "Optional description"
}
```

**PUT** `/api/units/:id` - Update unit (Org Admin or Unit Admin)

**DELETE** `/api/units/:id` - Delete unit (Org Admin only)

**POST** `/api/units/:id/users` - Assign user to unit
```json
{
  "userId": "user-id",
  "role": "INSPECTOR"
}
```

**DELETE** `/api/units/:id/users/:userId` - Remove user from unit

### Data Filtering

All data endpoints now automatically filter by accessible units:
- `GET /api/inspections` - Only shows inspections from accessible units
- `GET /api/inspection-plans` - Only shows plans from accessible units
- `GET /api/lookups` - Only shows lookups from accessible units
- `GET /api/specs` - Shows unit-specific specs + shared specs (unitId = null)

Optional `unitId` query parameter to filter by specific unit:
- `GET /api/inspections?unitId=xxx`
- `GET /api/inspection-plans?unitId=xxx`

### Creating Data

All create endpoints now require `unitId`:
- **Inspection Plans**: `unitId` required
- **Lookups**: `unitId` required
- **Specs**: `unitId` optional (null = shared)
- **Inspections**: `unitId` optional (uses plan's unitId if not provided)

## Migration Steps

1. **Run Prisma Migration**:
   ```bash
   cd backend
   npx prisma migrate dev --name add_multi_unit_structure
   ```

2. **Create Initial Unit** (as Org Admin):
   ```bash
   # First, create a user (via register endpoint)
   # Then assign them as ORG_ADMIN to a unit
   POST /api/units
   POST /api/units/:unitId/users
   ```

3. **Migrate Existing Data**:
   - Existing data will need to be assigned to units
   - Create a migration script to assign all existing data to a default unit

## Usage Examples

### Creating a Unit and Assigning Users

1. **Org Admin creates a unit**:
   ```bash
   POST /api/units
   {
     "name": "West Coast Operations",
     "description": "West Coast production facilities"
   }
   ```

2. **Assign users to the unit**:
   ```bash
   POST /api/units/:unitId/users
   {
     "userId": "user-id",
     "role": "UNIT_ADMIN"
   }
   ```

3. **Unit Admin creates inspection plan**:
   ```bash
   POST /api/inspection-plans
   {
     "name": "Broccoli Receiving",
     "unitId": "unit-id",
     "commodity": "Broccoli",
     "controlPoint": "Receiving",
     "fields": [...]
   }
   ```

4. **Inspector creates inspection**:
   ```bash
   POST /api/inspections
   {
     "planId": "plan-id",
     "unitId": "unit-id", // Optional - uses plan's unit
     "inspectorIds": ["inspector-id"],
     "values": [...]
   }
   ```

## Access Control Flow

1. User authenticates → JWT token contains `userId`
2. Middleware loads user's unit assignments
3. All queries automatically filter by accessible unit IDs
4. Org Admins bypass unit filtering (see all units)
5. Unit Admins, Inspectors, Viewers only see their assigned unit

## Security Considerations

- **Data Isolation**: Enforced at database query level
- **API Level**: All endpoints check unit access before returning data
- **JWT Tokens**: Don't contain unit info (loaded from DB on each request)
- **Public API**: Inspections created via API key are associated with plan's unit

## Notes

- Specs can be shared (unitId = null) or unit-specific
- Org Admins can see and manage all units
- Users can be assigned to multiple units (with different roles)
- When a user is assigned to multiple units, they see data from all their units
- Primary role is determined by highest role across all unit assignments

