# Auto-Apply USDA Specs from PACA Guidelines

## Overview

When a user selects a commodity in an inspection plan or inspection, automatically apply USDA specifications from the PACA guidelines JSON file. This includes:
- US Grade Standard
- Optimum Transit Temperature
- Defect tracking fields based on commodity
- PACA tolerance fields (total defects, serious defects, decay, etc.)
- Delivery day guidelines

## Features to Implement

### 1. PACA Guidelines Service

Create a service to load and query PACA guidelines:
- Load PACA guidelines JSON file
- Query guidelines by commodity name
- Get delivery day guidelines
- Get defect tolerances for specific day

**Files to create:**
- `backend/src/services/pacaService.ts` - PACA guidelines service

### 2. PACA Guidelines API

Create API endpoint to fetch PACA guidelines:
- `GET /api/paca/commodities` - List all available commodities
- `GET /api/paca/commodity/:name` - Get full guidelines for a commodity
- `GET /api/paca/commodity/:name/day/:day` - Get guidelines for specific delivery day

**Files to create:**
- `backend/src/routes/paca.ts` - PACA guidelines API routes

### 3. Auto-Apply in Inspection Plan Builder

When commodity is selected in plan builder:
- Auto-populate US Grade Standard field
- Auto-populate Optimum Transit Temperature field
- Auto-create defect tracking fields for that commodity's defects
- Auto-create PACA tolerance fields (total defects %, serious defects %, decay %, etc.)
- Show PACA guidelines summary

**Files to modify:**
- `web/app/inspection-plans/[id]/builder/page.tsx` - Add auto-apply logic
- `web/components/PACASpecsPreview.tsx` - Component to show applied specs

### 4. Auto-Apply in Inspection Creation

When creating an inspection from a plan with a commodity:
- Auto-load applicable defects for the commodity
- Pre-populate defect tracking section
- Set up PACA compliance calculation
- Add delivery day field if not present

**Files to modify:**
- `web/app/inspections/[id]/page.tsx` - Add auto-applied specs display
- `mobile/src/screens/InspectionFormScreen.tsx` - Auto-apply in mobile

### 5. Database Schema Updates

Add fields to store PACA-applied specs:
- Add `usGradeStandard` to InspectionPlan (optional, from PACA)
- Add `optimumTransitTemp` to InspectionPlan (optional, from PACA)
- Add `deliveryDay` to Inspection (for PACA calculation)
- Store PACA guidelines reference in plan metadata

**Files to modify:**
- `backend/prisma/schema.prisma` - Add fields

## Implementation Details

### PACA Service Structure

```typescript
interface PACAGuidelines {
  name: string;
  us_grade_standard: string | null;
  optimum_transit_temp_f: number;
  optimum_transit_temp_range: string | null;
  chilling_injury: boolean;
  delivery_guidelines: Array<{
    day: number;
    total_defects_allowed_percent: number;
    serious_defects_allowed_percent: number;
    decay_allowed_percent: number;
    other_serious_defects_percent: number;
    minor_defects_allowed_percent: number;
  }>;
}

// Service methods:
- getCommodityGuidelines(commodityName: string): PACAGuidelines | null
- getDeliveryDayGuidelines(commodityName: string, day: number): DeliveryGuidelines | null
- getAllCommodities(): string[]
- getDefectTolerances(commodityName: string, day: number): DefectTolerances
```

### Auto-Apply Flow

1. **User selects commodity in plan builder**
   - Trigger: `onCommodityChange` event
   - Load PACA guidelines for selected commodity
   - Show preview of specs that will be applied
   - User confirms or modifies

2. **Auto-create fields:**
   - US Grade Standard (Text field, pre-filled)
   - Optimum Transit Temp (Temperature field, pre-filled)
   - Total Inspected Quantity (Integer, required)
   - Delivery Day (Integer 1-5, required for PACA)
   - Defect tracking fields (one per defect group for the commodity)

3. **Auto-create defect fields:**
   - For each defect group (Decay, Physical Damage, etc.)
   - Create a field to track quantity of that defect type
   - Link to the defect types in the database

4. **PACA Compliance Fields:**
   - Total Defects % (calculated)
   - Serious Defects % (calculated)
   - Decay % (calculated)
   - Pass/Fail Status (calculated based on PACA tolerances)

### Inspection Plan Builder Updates

When commodity changes:
```typescript
const handleCommodityChange = async (commodity: string) => {
  if (!commodity) return;
  
  // Load PACA guidelines
  const guidelines = await api.get(`/paca/commodity/${commodity}`);
  
  // Auto-create/update fields
  const newFields = [
    // US Grade Standard
    { specId: usGradeSpecId, order: 1, required: true, defaultValue: guidelines.us_grade_standard },
    // Transit Temp
    { specId: tempSpecId, order: 2, required: true, defaultValue: guidelines.optimum_transit_temp_f },
    // Delivery Day
    { specId: deliveryDaySpecId, order: 3, required: true },
    // Total Quantity
    { specId: quantitySpecId, order: 4, required: true },
    // Defect tracking fields (one per group)
    ...defectGroupFields,
  ];
  
  setFields([...existingFields, ...newFields]);
  setPACAGuidelines(guidelines);
};
```

### PACA Compliance Calculation

When inspection is saved/updated:
```typescript
const calculatePACACompliance = (inspection, guidelines, deliveryDay) => {
  const dayGuidelines = guidelines.delivery_guidelines.find(g => g.day === deliveryDay);
  
  const totalQuantity = inspection.values.find(v => v.field.spec.name === 'Total Quantity')?.value;
  const totalDefects = sum of all defect quantities;
  const decayDefects = sum of decay defect quantities;
  const seriousDefects = decayDefects + other serious defects;
  
  const totalDefectsPercent = (totalDefects / totalQuantity) * 100;
  const decayPercent = (decayDefects / totalQuantity) * 100;
  const seriousDefectsPercent = (seriousDefects / totalQuantity) * 100;
  
  const pass = 
    totalDefectsPercent <= dayGuidelines.total_defects_allowed_percent &&
    seriousDefectsPercent <= dayGuidelines.serious_defects_allowed_percent &&
    decayPercent <= dayGuidelines.decay_allowed_percent;
  
  return { pass, totalDefectsPercent, decayPercent, seriousDefectsPercent, dayGuidelines };
};
```

## Files to Create/Modify

### Backend
- `backend/src/services/pacaService.ts` (new) - Load and query PACA guidelines
- `backend/src/routes/paca.ts` (new) - PACA API endpoints
- `backend/src/index.ts` (modify) - Add PACA routes
- `backend/prisma/schema.prisma` (modify) - Add PACA-related fields

### Web
- `web/components/PACASpecsPreview.tsx` (new) - Show PACA specs preview
- `web/components/PACACompliance.tsx` (new) - Show PACA compliance status
- `web/app/inspection-plans/[id]/builder/page.tsx` (modify) - Add auto-apply logic
- `web/app/inspections/[id]/page.tsx` (modify) - Show PACA compliance
- `web/lib/paca.ts` (new) - Frontend PACA utilities

### Mobile
- `mobile/src/services/pacaService.ts` (new) - Mobile PACA service
- `mobile/src/screens/InspectionFormScreen.tsx` (modify) - Auto-apply in mobile

## Implementation Steps

1. **Create PACA Service** - Load JSON and provide query methods
2. **Create PACA API Routes** - Expose guidelines via API
3. **Update Schema** - Add PACA-related fields to InspectionPlan and Inspection
4. **Update Plan Builder** - Add commodity change handler with auto-apply
5. **Create Specs if Missing** - Auto-create common specs (US Grade, Temp, etc.) if they don't exist
6. **Add Defect Tracking** - Auto-create defect quantity fields for commodity
7. **PACA Compliance Component** - Build UI to show compliance status
8. **Mobile Integration** - Apply same logic in mobile app

## Success Criteria

- Selecting a commodity in plan builder automatically applies USDA specs
- US Grade Standard and Transit Temp are auto-populated
- Defect tracking fields are auto-created for the commodity
- PACA tolerance fields are created and linked to guidelines
- Inspections automatically calculate PACA compliance
- Pass/fail status is determined based on PACA guidelines
- Delivery day selection updates PACA tolerances
- All specs are visible and editable by user



