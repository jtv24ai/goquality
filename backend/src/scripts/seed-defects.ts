import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Defect data based on USDA standards and PACA guidelines
const defectData = {
  'Broccoli': {
    groups: [
      {
        name: 'Decay',
        description: 'Any breakdown, soft rot, bacterial rot, or other decomposition',
        defects: [
          { name: 'Soft Rot', description: 'Bacterial soft rot causing tissue breakdown' },
          { name: 'Bacterial Rot', description: 'Bacterial infection causing decay' },
          { name: 'Fungal Decay', description: 'Fungal infection causing deterioration' },
        ]
      },
      {
        name: 'Discoloration',
        description: 'Color defects affecting quality',
        defects: [
          { name: 'Yellowing', description: 'Yellow discoloration of florets' },
          { name: 'Browning', description: 'Brown discoloration of florets or stems' },
          { name: 'Purple Discoloration', description: 'Excessive purple coloring beyond normal' },
        ]
      },
      {
        name: 'Physical Damage',
        description: 'Mechanical or physical injury',
        defects: [
          { name: 'Bruising', description: 'Bruised or crushed areas' },
          { name: 'Cuts', description: 'Cut or torn florets' },
          { name: 'Broken Stems', description: 'Broken or damaged stems' },
        ]
      },
      {
        name: 'Quality Defects',
        description: 'Quality issues affecting marketability',
        defects: [
          { name: 'Loose Heads', description: 'Heads that are not compact' },
          { name: 'Overmature', description: 'Overmature heads with open florets' },
          { name: 'Undersized', description: 'Heads smaller than specified size' },
          { name: 'Insect Damage', description: 'Damage from insects' },
        ]
      }
    ]
  },
  'Beets': {
    groups: [
      {
        name: 'Decay',
        description: 'Any breakdown, soft rot, bacterial rot, or other decomposition',
        defects: [
          { name: 'Soft Rot', description: 'Bacterial soft rot causing tissue breakdown' },
          { name: 'Bacterial Rot', description: 'Bacterial infection causing decay' },
          { name: 'Fungal Decay', description: 'Fungal infection causing deterioration' },
        ]
      },
      {
        name: 'Physical Damage',
        description: 'Mechanical or physical injury',
        defects: [
          { name: 'Cracks', description: 'Cracks in the root' },
          { name: 'Splits', description: 'Splits in the root' },
          { name: 'Bruising', description: 'Bruised areas' },
          { name: 'Cuts', description: 'Cut or torn areas' },
        ]
      },
      {
        name: 'Quality Defects',
        description: 'Quality issues affecting marketability',
        defects: [
          { name: 'Misshapen', description: 'Abnormally shaped roots' },
          { name: 'Undersized', description: 'Roots smaller than specified size' },
          { name: 'Oversized', description: 'Roots larger than specified size' },
          { name: 'Scarring', description: 'Surface scarring affecting appearance' },
          { name: 'Insect Damage', description: 'Damage from insects' },
        ]
      }
    ]
  },
  'Cabbage': {
    groups: [
      {
        name: 'Decay',
        description: 'Any breakdown, soft rot, bacterial rot, or other decomposition',
        defects: [
          { name: 'Soft Rot', description: 'Bacterial soft rot causing tissue breakdown' },
          { name: 'Bacterial Rot', description: 'Bacterial infection causing decay' },
          { name: 'Fungal Decay', description: 'Fungal infection causing deterioration' },
        ]
      },
      {
        name: 'Physical Damage',
        description: 'Mechanical or physical injury',
        defects: [
          { name: 'Bruising', description: 'Bruised or crushed areas' },
          { name: 'Cuts', description: 'Cut or torn leaves' },
          { name: 'Splits', description: 'Splits in the head' },
          { name: 'Cracked Heads', description: 'Cracked or broken heads' },
        ]
      },
      {
        name: 'Quality Defects',
        description: 'Quality issues affecting marketability',
        defects: [
          { name: 'Loose Heads', description: 'Heads that are not firm' },
          { name: 'Overmature', description: 'Overmature heads' },
          { name: 'Undersized', description: 'Heads smaller than specified size' },
          { name: 'Worm Damage', description: 'Damage from worms or insects' },
          { name: 'Discoloration', description: 'Abnormal discoloration' },
        ]
      }
    ]
  },
  'Carrots': {
    groups: [
      {
        name: 'Decay',
        description: 'Any breakdown, soft rot, bacterial rot, or other decomposition',
        defects: [
          { name: 'Soft Rot', description: 'Bacterial soft rot causing tissue breakdown' },
          { name: 'Bacterial Rot', description: 'Bacterial infection causing decay' },
          { name: 'Fungal Decay', description: 'Fungal infection causing deterioration' },
        ]
      },
      {
        name: 'Physical Damage',
        description: 'Mechanical or physical injury',
        defects: [
          { name: 'Cracks', description: 'Cracks in the root' },
          { name: 'Splits', description: 'Splits in the root' },
          { name: 'Bruising', description: 'Bruised areas' },
          { name: 'Cuts', description: 'Cut or torn areas' },
          { name: 'Broken Roots', description: 'Broken or severed roots' },
        ]
      },
      {
        name: 'Quality Defects',
        description: 'Quality issues affecting marketability',
        defects: [
          { name: 'Misshapen', description: 'Abnormally shaped roots' },
          { name: 'Forked', description: 'Forked or branched roots' },
          { name: 'Undersized', description: 'Roots smaller than specified size' },
          { name: 'Oversized', description: 'Roots larger than specified size' },
          { name: 'Green Shoulders', description: 'Green coloring on the crown' },
          { name: 'Sunburn', description: 'Sunburn damage' },
          { name: 'Insect Damage', description: 'Damage from insects' },
        ]
      }
    ]
  },
  'Celery': {
    groups: [
      {
        name: 'Decay',
        description: 'Any breakdown, soft rot, bacterial rot, or other decomposition',
        defects: [
          { name: 'Soft Rot', description: 'Bacterial soft rot causing tissue breakdown' },
          { name: 'Bacterial Rot', description: 'Bacterial infection causing decay' },
          { name: 'Fungal Decay', description: 'Fungal infection causing deterioration' },
        ]
      },
      {
        name: 'Physical Damage',
        description: 'Mechanical or physical injury',
        defects: [
          { name: 'Bruising', description: 'Bruised or crushed areas' },
          { name: 'Cuts', description: 'Cut or torn stalks' },
          { name: 'Broken Stalks', description: 'Broken or damaged stalks' },
          { name: 'Split Stalks', description: 'Split or cracked stalks' },
        ]
      },
      {
        name: 'Quality Defects',
        description: 'Quality issues affecting marketability',
        defects: [
          { name: 'Pithiness', description: 'Pithy or hollow stalks' },
          { name: 'Stringiness', description: 'Stringy or fibrous stalks' },
          { name: 'Undersized', description: 'Stalks smaller than specified size' },
          { name: 'Discoloration', description: 'Abnormal discoloration' },
          { name: 'Insect Damage', description: 'Damage from insects' },
        ]
      }
    ]
  },
  'Cauliflower': {
    groups: [
      {
        name: 'Decay',
        description: 'Any breakdown, soft rot, bacterial rot, or other decomposition',
        defects: [
          { name: 'Soft Rot', description: 'Bacterial soft rot causing tissue breakdown' },
          { name: 'Bacterial Rot', description: 'Bacterial infection causing decay' },
          { name: 'Fungal Decay', description: 'Fungal infection causing deterioration' },
        ]
      },
      {
        name: 'Discoloration',
        description: 'Color defects affecting quality',
        defects: [
          { name: 'Yellowing', description: 'Yellow discoloration of curds' },
          { name: 'Browning', description: 'Brown discoloration of curds' },
          { name: 'Ricey', description: 'Ricey appearance of curds' },
          { name: 'Discolored Curds', description: 'Abnormal color in curds' },
        ]
      },
      {
        name: 'Physical Damage',
        description: 'Mechanical or physical injury',
        defects: [
          { name: 'Bruising', description: 'Bruised or crushed areas' },
          { name: 'Cuts', description: 'Cut or torn curds' },
          { name: 'Broken Heads', description: 'Broken or damaged heads' },
        ]
      },
      {
        name: 'Quality Defects',
        description: 'Quality issues affecting marketability',
        defects: [
          { name: 'Loose Heads', description: 'Heads that are not compact' },
          { name: 'Overmature', description: 'Overmature heads' },
          { name: 'Undersized', description: 'Heads smaller than specified size' },
          { name: 'Buttoning', description: 'Premature formation of small heads' },
          { name: 'Insect Damage', description: 'Damage from insects' },
        ]
      }
    ]
  },
  'Lettuce': {
    groups: [
      {
        name: 'Decay',
        description: 'Any breakdown, soft rot, bacterial rot, or other decomposition',
        defects: [
          { name: 'Soft Rot', description: 'Bacterial soft rot causing tissue breakdown' },
          { name: 'Bacterial Rot', description: 'Bacterial infection causing decay' },
          { name: 'Fungal Decay', description: 'Fungal infection causing deterioration' },
        ]
      },
      {
        name: 'Physical Damage',
        description: 'Mechanical or physical injury',
        defects: [
          { name: 'Bruising', description: 'Bruised or crushed leaves' },
          { name: 'Cuts', description: 'Cut or torn leaves' },
          { name: 'Broken Leaves', description: 'Broken or damaged leaves' },
          { name: 'Wilted', description: 'Wilted or limp leaves' },
        ]
      },
      {
        name: 'Quality Defects',
        description: 'Quality issues affecting marketability',
        defects: [
          { name: 'Tipburn', description: 'Tipburn on leaf edges' },
          { name: 'Bolting', description: 'Seed stalk formation' },
          { name: 'Undersized', description: 'Heads smaller than specified size' },
          { name: 'Loose Heads', description: 'Heads that are not firm' },
          { name: 'Discoloration', description: 'Abnormal discoloration' },
          { name: 'Insect Damage', description: 'Damage from insects' },
        ]
      }
    ]
  }
};

async function seedDefects() {
  console.log('🌱 Starting defect database seeding...\n');

  try {
    // Get or create a default unit (we'll use the first unit or create one)
    let defaultUnit = await prisma.unit.findFirst();
    
    if (!defaultUnit) {
      console.log('Creating default unit...');
      defaultUnit = await prisma.unit.create({
        data: {
          name: 'Default Unit',
          description: 'Default unit for defect database',
        },
      });
    }

    console.log(`Using unit: ${defaultUnit.name} (${defaultUnit.id})\n`);

    // Process each commodity
    for (const [commodity, data] of Object.entries(defectData)) {
      console.log(`📦 Processing ${commodity}...`);

      // Create defect groups and types for this commodity
      for (const groupData of data.groups) {
        // Create or get defect group
        let defectGroup = await prisma.defectGroup.findFirst({
          where: {
            name: groupData.name,
            unitId: defaultUnit.id,
          },
        });

        if (!defectGroup) {
          defectGroup = await prisma.defectGroup.create({
            data: {
              name: groupData.name,
              description: groupData.description,
              unitId: defaultUnit.id,
            },
          });
        }

        // Create defect types in this group
        for (const defectData of groupData.defects) {
          const existingDefect = await prisma.defectType.findFirst({
            where: {
              name: defectData.name,
              groupId: defectGroup.id,
              commodity: commodity,
              unitId: defaultUnit.id,
            },
          });

          if (!existingDefect) {
            await prisma.defectType.create({
              data: {
                name: defectData.name,
                description: defectData.description,
                groupId: defectGroup.id,
                commodity: commodity,
                unitId: defaultUnit.id,
              },
            });
            console.log(`  ✅ Created defect: ${defectData.name}`);
          } else {
            console.log(`  ⏭️  Skipped (exists): ${defectData.name}`);
          }
        }
      }

      console.log(`✅ Completed ${commodity}\n`);
    }

    console.log('✨ Defect database seeding completed!');
    
    // Print summary
    const totalGroups = await prisma.defectGroup.count({
      where: { unitId: defaultUnit.id },
    });
    const totalDefects = await prisma.defectType.count({
      where: { unitId: defaultUnit.id },
    });

    console.log(`\n📊 Summary:`);
    console.log(`   - Defect Groups: ${totalGroups}`);
    console.log(`   - Defect Types: ${totalDefects}`);
    console.log(`   - Commodities: ${Object.keys(defectData).length}`);

  } catch (error) {
    console.error('❌ Error seeding defects:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seed function
seedDefects()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

