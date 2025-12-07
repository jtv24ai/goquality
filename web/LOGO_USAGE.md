# Logo Usage Guide

## Overview

The GO Quality logo is based on a checkmark design, symbolizing quality confirmation and completed steps. The logo is available in multiple formats and sizes for different use cases.

## Logo Components

### 1. Full Logo Component (`Logo.tsx`)

The `Logo` component provides a flexible, scalable logo that can be used throughout the application.

**Usage:**
```tsx
import Logo from '@/components/Logo';

// Full logo with text
<Logo width={200} height={60} variant="full" />

// Icon only (checkmark circle)
<Logo width={84} height={84} variant="icon" />

// Text only
<Logo width={200} height={60} variant="text" />
```

**Props:**
- `width` (number, default: 200) - Logo width in pixels
- `height` (number, default: 60) - Logo height in pixels
- `className` (string) - Additional CSS classes
- `variant` ('full' | 'icon' | 'text') - Logo variant to display

### 2. Checkmark Icon Component (`CheckmarkIcon.tsx`)

A reusable checkmark icon component for indicating completed steps, success states, and confirmations throughout the site.

**Usage:**
```tsx
import CheckmarkIcon from '@/components/CheckmarkIcon';

// Filled checkmark (default)
<CheckmarkIcon size={24} variant="filled" color="primary" />

// Outline checkmark
<CheckmarkIcon size={32} variant="outline" color="primary" />

// Simple checkmark
<CheckmarkIcon size={20} variant="simple" color="success" />
```

**Props:**
- `size` (number, default: 24) - Icon size in pixels
- `className` (string) - Additional CSS classes
- `variant` ('filled' | 'outline' | 'simple') - Icon style
- `color` ('primary' | 'white' | 'success') - Icon color

**Use Cases:**
- ✅ Completed inspection steps
- ✅ Success messages
- ✅ Confirmed actions
- ✅ Quality check indicators
- ✅ Form validation success
- ✅ Task completion

## Logo Files

### PNG Files (in `/public`)

- `logo.png` (400x120) - Standard logo
- `logo@2x.png` (800x240) - High-resolution logo for retina displays
- `logo-icon.png` (84x84) - Icon only
- `logo-icon@2x.png` (168x168) - High-resolution icon
- `favicon.png` (32x32) - Browser favicon

### SVG File

- `logo.svg` - Scalable vector logo (source file)

## Regenerating Logo Files

To regenerate PNG files from the SVG source:

```bash
npm run generate-logo
```

This will create all PNG variants in the `/public` directory.

## Design Specifications

### Colors
- **Primary Green**: `#228B22` (Forest Green)
- **Dark Green**: `#1a6b1a`
- **Darker Green**: `#135013`
- **Text Gray**: `#6B7280`

### Typography
- **Brand Name**: Helvetica Neue, Bold, 36px
- **Tagline**: Helvetica Neue, Medium, 16px

### Checkmark Design
- White checkmark on forest green gradient circle
- Rounded line caps and joins
- Clear, bold stroke for visibility

## Best Practices

1. **Maintain Aspect Ratio**: Always maintain the logo's aspect ratio when resizing
2. **Minimum Size**: Don't make the logo smaller than 120px width for full logo, 32px for icon
3. **Spacing**: Provide adequate white space around the logo (at least 20% of logo height)
4. **Background**: Logo works best on white or light backgrounds
5. **Consistency**: Use the same logo variant throughout a page/section

## Integration Examples

### Navigation Bar
```tsx
<Link href="/">
  <Logo width={140} height={42} variant="full" />
</Link>
```

### Login Page
```tsx
<div className="text-center mb-8">
  <Logo width={240} height={72} variant="full" />
</div>
```

### Step Completion Indicator
```tsx
<div className="flex items-center space-x-2">
  <CheckmarkIcon size={20} variant="filled" color="primary" />
  <span>Step completed</span>
</div>
```

### Success Message
```tsx
<div className="flex items-center space-x-3 p-4 bg-green-50 rounded-lg">
  <CheckmarkIcon size={24} variant="filled" color="primary" />
  <p>Inspection saved successfully!</p>
</div>
```



