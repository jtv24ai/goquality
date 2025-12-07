# Defect Database Documentation

## Overview

The defect database contains comprehensive defect information for fresh produce commodities based on USDA inspection standards and PACA (Perishable Agricultural Commodities Act) guidelines.

## Database Structure

### DefectGroup
Groups defects into logical categories:
- **Decay**: Any breakdown, soft rot, bacterial rot, or other decomposition
- **Discoloration**: Color defects affecting quality
- **Physical Damage**: Mechanical or physical injury
- **Quality Defects**: Quality issues affecting marketability

### DefectType
Individual defect types linked to specific commodities and groups.

**Fields:**
- `name`: Defect name (e.g., "Soft Rot", "Bruising")
- `description`: Detailed description of the defect
- `commodity`: Commodity this defect applies to (Broccoli, Beets, Cabbage, etc.)
- `groupId`: Reference to the defect group
- `unitId`: Unit/organization this defect belongs to

## Supported Commodities

The database includes defects for the following commodities:

1. **Broccoli**
2. **Beets**
3. **Cabbage**
4. **Carrots**
5. **Celery**
6. **Cauliflower**
7. **Lettuce**

## Defect Categories by Commodity

### Broccoli
- **Decay**: Soft Rot, Bacterial Rot, Fungal Decay
- **Discoloration**: Yellowing, Browning, Purple Discoloration
- **Physical Damage**: Bruising, Cuts, Broken Stems
- **Quality Defects**: Loose Heads, Overmature, Undersized, Insect Damage

### Beets
- **Decay**: Soft Rot, Bacterial Rot, Fungal Decay
- **Physical Damage**: Cracks, Splits, Bruising, Cuts
- **Quality Defects**: Misshapen, Undersized, Oversized, Scarring, Insect Damage

### Cabbage
- **Decay**: Soft Rot, Bacterial Rot, Fungal Decay
- **Physical Damage**: Bruising, Cuts, Splits, Cracked Heads
- **Quality Defects**: Loose Heads, Overmature, Undersized, Worm Damage, Discoloration

### Carrots
- **Decay**: Soft Rot, Bacterial Rot, Fungal Decay
- **Physical Damage**: Cracks, Splits, Bruising, Cuts, Broken Roots
- **Quality Defects**: Misshapen, Forked, Undersized, Oversized, Green Shoulders, Sunburn, Insect Damage

### Celery
- **Decay**: Soft Rot, Bacterial Rot, Fungal Decay
- **Physical Damage**: Bruising, Cuts, Broken Stalks, Split Stalks
- **Quality Defects**: Pithiness, Stringiness, Undersized, Discoloration, Insect Damage

### Cauliflower
- **Decay**: Soft Rot, Bacterial Rot, Fungal Decay
- **Discoloration**: Yellowing, Browning, Ricey, Discolored Curds
- **Physical Damage**: Bruising, Cuts, Broken Heads
- **Quality Defects**: Loose Heads, Overmature, Undersized, Buttoning, Insect Damage

### Lettuce
- **Decay**: Soft Rot, Bacterial Rot, Fungal Decay
- **Physical Damage**: Bruising, Cuts, Broken Leaves, Wilted
- **Quality Defects**: Tipburn, Bolting, Undersized, Loose Heads, Discoloration, Insect Damage

## PACA Guidelines Integration

The defect database aligns with PACA Good Delivery Guidelines which specify:

- **Total Defects Allowed**: Percentage of defects allowed in a shipment
- **Serious Defects**: More critical defects (decay, serious damage)
- **Decay Allowed**: Specific percentage for decay defects
- **Minor Defects**: Less critical quality issues

### Example: Broccoli Day 1 Standards
- Total Defects Allowed: 10%
- Serious Defects Allowed: 10%
- Decay Allowed: 2%
- Other Serious Defects: 8%
- Minor Defects: 0%

## Usage

### Seeding the Database

To populate the defect database:

```bash
cd backend
npm run seed:defects
```

This will:
1. Create defect groups for each commodity
2. Create defect types linked to commodities
3. Associate all defects with the default unit

### Querying Defects

**Get all defects for a commodity:**
```typescript
const broccoliDefects = await prisma.defectType.findMany({
  where: {
    commodity: 'Broccoli',
    unitId: unitId,
  },
  include: {
    group: true,
  },
});
```

**Get defects by group:**
```typescript
const decayDefects = await prisma.defectType.findMany({
  where: {
    group: {
      name: 'Decay',
    },
    commodity: 'Carrots',
    unitId: unitId,
  },
});
```

## API Endpoints

The defect data is accessible through the existing API routes:
- `GET /api/defects` - List all defects (filtered by unit)
- `GET /api/defects?commodity=Broccoli` - Filter by commodity
- `GET /api/defect-groups` - List defect groups

## Data Sources

- **USDA Grade Standards**: Official USDA inspection standards
- **PACA Guidelines**: Perishable Agricultural Commodities Act Good Delivery Guidelines
- **Industry Best Practices**: Common quality standards in fresh produce industry

## Future Enhancements

- Add defect severity levels (Critical, Major, Minor)
- Link defects to PACA tolerance percentages
- Add defect photos/examples
- Support for additional commodities
- Defect trending and analytics



