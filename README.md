# GOQuality - Quality Control Inspection App

A comprehensive quality control inspection application with mobile (iOS/Android) and web interfaces, featuring customizable inspection templates, AI-powered image analysis, label scanning/OCR, and agent-enhanced data management.

## Project Structure

```
GOQuality/
├── mobile/                 # React Native app
├── web/                    # Next.js web app
├── backend/                # Express API
└── shared/                 # Shared types and utilities
```

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- PostgreSQL
- npm or yarn

### Installation

```bash
# Install all dependencies
npm run install:all
```

### Development

```bash
# Run backend and web in development mode
npm run dev

# Or run individually
npm run dev:backend
npm run dev:web
```

## Technology Stack

- **Mobile App**: React Native
- **Web App**: Next.js
- **Backend API**: Node.js with Express
- **Database**: PostgreSQL with Prisma ORM
- **AI/ML**: OpenAI API (GPT-4 Vision)

## Features

### Core Features
- ✅ Customizable inspection templates with visual drag-and-drop builder
- ✅ Barcode scanning and label OCR (GPT-4 Vision)
- ✅ AI-powered image counting and quality analysis
- ✅ Multi-unit organizational structure with data isolation
- ✅ Role-based access control (ORG_ADMIN, UNIT_ADMIN, INSPECTOR, VIEWER)
- ✅ Web dashboard with analytics and reporting
- ✅ Mobile app (iOS/Android) with offline-ready architecture

### AI Agents
- ✅ **Mapper Agent**: Label OCR and automatic data mapping to inspection fields
- ✅ **USDA Inspector Agent**: Commodity profiles with PACA standards, shelf life estimation, temperature limits
- ✅ **QC Agent**: Statistical sampling, item counting, anomaly detection
- ✅ **USDA Defect Research Agent**: Researches and populates USDA defects from official sources

### PACA & USDA Integration
- ✅ PACA Good Delivery Guidelines integration
- ✅ US Grade Standard format parsing (e.g., "15-8-3" = 15% total, 8% serious, 3% decay)
- ✅ Automatic PACA compliance calculation
- ✅ Delivery day guidelines (Day 1-5)
- ✅ Commodity-specific defect database
- ✅ USDA defect research from .gov/.edu sources

### Specifications Module
- ✅ Pre-load USDA and defect information per commodity
- ✅ Control point-specific configurations (Field, Receiving, PackLine, ColdStorage, Shipping)
- ✅ Auto-population from USDA Inspector Agent
- ✅ Defect organization (serious/non-serious sections)
- ✅ Drag-and-drop defect reordering
- ✅ Copy specifications to other control points

### Translation System
- ✅ AI-powered on-the-fly translation (GPT-based)
- ✅ Translates all UI text, user data, lookup values, and dynamic content
- ✅ Language selector with persistence
- ✅ Translation caching for performance

### Advanced Web Features
- ✅ Advanced filtering and search
- ✅ CSV export functionality
- ✅ Analytics dashboard with charts
- ✅ Supplier performance metrics
- ✅ Quality trends and statistics
- ✅ Unit management UI
- ✅ Inspection plan builder with drag-and-drop
- ✅ Modern UI design (white background, forest green highlights, Helvetica font)

