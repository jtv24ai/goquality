# Quick Start Guide - View the Website

## Prerequisites Check

Before starting, make sure you have:
1. Node.js installed (v18+)
2. PostgreSQL database running
3. Environment variables configured

## Step 1: Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install web dependencies  
cd ../web
npm install
```

## Step 2: Set Up Environment Variables

**Backend** (`backend/.env`):
```env
DATABASE_URL="postgresql://user:password@localhost:5432/goquality?schema=public"
JWT_SECRET="your-secret-key"
JWT_REFRESH_SECRET="your-refresh-secret"
OPENAI_API_KEY="your-openai-api-key"
PORT=3001
NODE_ENV=development
```

**Web** (`web/.env.local`):
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## Step 3: Set Up Database

```bash
cd backend
npx prisma generate
npx prisma migrate dev
```

## Step 4: Start Servers

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```
Backend will run on: **http://localhost:3001**

**Terminal 2 - Web:**
```bash
cd web
npm run dev
```
Web will run on: **http://localhost:3000**

## Step 5: Access the Website

Open your browser and navigate to:
**http://localhost:3000**

### Default Login
You'll need to register a user first via the API or create one directly in the database.

## Features to See

1. **Login Page** - Glassmorphism design with green gradient background
2. **Navigation** - Glass navigation bar with smooth transitions
3. **Dashboard** - Analytics with glass cards
4. **Inspections** - List view with filtering and export
5. **Inspection Plans** - Visual plan builder
6. **Units** - Unit management interface
7. **Translation** - Language selector in navigation (translates all content)

## Troubleshooting

- **Port already in use**: Change PORT in backend/.env or kill existing processes
- **Database connection error**: Check DATABASE_URL in backend/.env
- **API errors**: Make sure backend is running on port 3001
- **Styling not working**: Run `npm install` in web directory to install Tailwind CSS



