# GOQuality Setup Guide

## Prerequisites

- Node.js >= 18.0.0
- PostgreSQL database
- npm or yarn
- OpenAI API key (for AI features)

## Installation

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Set up environment variables:**

   Backend (create `backend/.env`):
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/goquality?schema=public"
   JWT_SECRET="your-secret-key-change-this-in-production"
   JWT_REFRESH_SECRET="your-refresh-secret-key-change-this-in-production"
   JWT_EXPIRES_IN="15m"
   JWT_REFRESH_EXPIRES_IN="7d"
   OPENAI_API_KEY="your-openai-api-key"
   PORT=3001
   NODE_ENV=development
   ```

   Web (create `web/.env.local`):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:3001
   ```

3. **Set up database:**
   ```bash
   cd backend
   npx prisma generate
   npx prisma migrate dev --name init
   ```

4. **Start development servers:**

   Backend:
   ```bash
   npm run dev:backend
   ```

   Web:
   ```bash
   npm run dev:web
   ```

   Mobile:
   ```bash
   cd mobile
   npm start
   # Then run on iOS or Android
   npm run ios
   # or
   npm run android
   ```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh access token
- `GET /api/auth/me` - Get current user

### Inspections
- `GET /api/inspections` - List inspections
- `GET /api/inspections/:id` - Get inspection
- `POST /api/inspections` - Create inspection
- `PUT /api/inspections/:id` - Update inspection
- `DELETE /api/inspections/:id` - Delete inspection

### Inspection Plans
- `GET /api/inspection-plans` - List plans
- `GET /api/inspection-plans/:id` - Get plan
- `POST /api/inspection-plans` - Create plan (Admin only)
- `PUT /api/inspection-plans/:id` - Update plan (Admin only)
- `DELETE /api/inspection-plans/:id` - Delete plan (Admin only)

### Lookups
- `GET /api/lookups` - List lookups
- `GET /api/lookups/:id` - Get lookup
- `POST /api/lookups` - Create lookup (Admin only)
- `PUT /api/lookups/:id` - Update lookup (Admin only)
- `DELETE /api/lookups/:id` - Delete lookup (Admin only)

### Specs
- `GET /api/specs` - List specs
- `GET /api/specs/:id` - Get spec
- `POST /api/specs` - Create spec (Admin only)
- `PUT /api/specs/:id` - Update spec (Admin only)
- `DELETE /api/specs/:id` - Delete spec (Admin only)

### Label Scanning
- `POST /api/label-scan` - Scan label (barcode or image)
- `POST /api/label-scan/barcode-mapping` - Create/update barcode mapping

### Photos
- `POST /api/photos` - Upload photo
- `POST /api/photos/:id/count` - Count items in photo

### Units (Multi-Unit Management)
- `GET /api/units` - List accessible units
- `GET /api/units/:id` - Get unit details
- `POST /api/units` - Create unit (Org Admin only)
- `PUT /api/units/:id` - Update unit (Org Admin or Unit Admin)
- `DELETE /api/units/:id` - Delete unit (Org Admin only)
- `POST /api/units/:id/users` - Assign user to unit
- `DELETE /api/units/:id/users/:userId` - Remove user from unit

### Public API (External Integrations)
- `POST /api/public/inspections` - Submit inspection data using API key (no auth required)
  - Header: `X-API-Key: <inspection-plan-api-key>`
  - Body: `{ "values": [{ "fieldName": "Temperature", "value": 35.5 }] }`
- `GET /api/public/api-key/:planId` - Get API key info for a plan
- `GET /api/inspection-plans/:id/api-key` - Get API key (authenticated)
- `POST /api/inspection-plans/:id/regenerate-api-key` - Regenerate API key (Admin only)

## Features Implemented

✅ Project structure and monorepo setup
✅ Backend API with Express, PostgreSQL, Prisma
✅ JWT authentication
✅ **Multi-Unit Structure** - Complete data isolation between units
✅ Database schema for all core entities (unit-scoped)
✅ CRUD API endpoints for inspections, plans, lookups, specs (with unit filtering)
✅ Unit management endpoints
✅ Label scanning with OCR and text parsing
✅ AI-powered image counting
✅ Mobile app structure with React Native
✅ Web app structure with Next.js
✅ Dataset ingestion service (backend)
✅ Public API with API keys per inspection plan

## Public API Usage

Each Inspection Plan has a unique API key that can be used for external integrations. The API key is automatically generated when a plan is created.

### Example: Submit Inspection via API

```bash
curl -X POST http://localhost:3001/api/public/inspections \
  -H "X-API-Key: <your-plan-api-key>" \
  -H "Content-Type: application/json" \
  -d '{
    "values": [
      {"fieldName": "Temperature", "value": 35.5},
      {"fieldName": "Count", "value": 100},
      {"fieldName": "Comments", "value": "Good quality"}
    ]
  }'
```

### Get API Key

```bash
# Get API key for a plan (requires authentication)
curl -X GET http://localhost:3001/api/inspection-plans/<plan-id>/api-key \
  -H "Authorization: Bearer <your-access-token>"
```

### Regenerate API Key

```bash
# Regenerate API key (Admin only)
curl -X POST http://localhost:3001/api/inspection-plans/<plan-id>/regenerate-api-key \
  -H "Authorization: Bearer <your-access-token>"
```

## Next Steps

- Implement S3 file upload for photos
- Complete mobile camera integration
- Add offline sync for mobile app
- Implement inspection plan builder UI
- Add data views and analytics
- Add export functionality

