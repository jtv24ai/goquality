// Script to generate high-quality PNG logo from SVG
// Run with: node generate-logo.js

const fs = require('fs');
const path = require('path');

// SVG content for the logo
const logoSVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="400" height="120" viewBox="0 0 400 120" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Checkmark Icon -->
  <g transform="translate(0, 18)">
    <!-- Outer circle with gradient -->
    <defs>
      <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#228B22" />
        <stop offset="50%" stop-color="#1a6b1a" />
        <stop offset="100%" stop-color="#135013" />
      </linearGradient>
    </defs>
    
    <circle cx="42" cy="42" r="42" fill="url(#logoGradient)" stroke="#228B22" stroke-width="2"/>
    <circle cx="42" cy="42" r="38" fill="none" stroke="rgba(255, 255, 255, 0.3)" stroke-width="1"/>
    
    <!-- Checkmark -->
    <path d="M 16 42 L 28 54 L 56 20" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </g>
  
  <!-- Text -->
  <g transform="translate(100, 0)">
    <text x="0" y="45" font-size="36" font-weight="700" fill="#228B22" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" letter-spacing="-0.02em">GO QUALITY</text>
    <text x="0" y="75" font-size="16" font-weight="500" fill="#6B7280" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" letter-spacing="0.05em">QUALITY INSPECTION AGENT</text>
  </g>
</svg>`;

// Write SVG file
const svgPath = path.join(__dirname, 'logo.svg');
fs.writeFileSync(svgPath, logoSVG);
console.log('✅ SVG logo created at:', svgPath);
console.log('📝 Note: To convert to PNG, use an online tool like:');
console.log('   - https://convertio.co/svg-png/');
console.log('   - Or use ImageMagick: convert -density 300 logo.svg -quality 100 logo.png');



