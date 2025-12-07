const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const svgPath = path.join(__dirname, '../public/logo.svg');
const outputDir = path.join(__dirname, '../public');

// Read SVG
const svgBuffer = fs.readFileSync(svgPath);

// Generate different sizes
const sizes = [
  { name: 'logo.png', width: 400, height: 120 },
  { name: 'logo@2x.png', width: 800, height: 240 },
  { name: 'logo-icon.png', width: 84, height: 84 },
  { name: 'logo-icon@2x.png', width: 168, height: 168 },
  { name: 'favicon.png', width: 32, height: 32 },
];

async function generatePNGs() {
  console.log('🎨 Generating PNG logos from SVG...\n');
  
  for (const size of sizes) {
    try {
      await sharp(svgBuffer)
        .resize(size.width, size.height, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 0 }
        })
        .png({ quality: 100, compressionLevel: 9 })
        .toFile(path.join(outputDir, size.name));
      
      console.log(`✅ Generated ${size.name} (${size.width}x${size.height})`);
    } catch (error) {
      console.error(`❌ Error generating ${size.name}:`, error.message);
    }
  }
  
  console.log('\n✨ Logo generation complete!');
}

generatePNGs().catch(console.error);



