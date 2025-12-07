# Database Setup Guide

## Option 1: Using Docker (Recommended - Easiest)

If you have Docker installed:

```bash
# Start PostgreSQL in Docker
docker run --name goquality-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=goquality \
  -p 5432:5432 \
  -d postgres:15

# Verify it's running
docker ps | grep goquality-db
```

Then update `backend/.env`:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/goquality?schema=public"
```

## Option 2: Install PostgreSQL Locally

### macOS (using Homebrew):
```bash
# Install PostgreSQL
brew install postgresql@15

# Start PostgreSQL service
brew services start postgresql@15

# Create database
createdb goquality
```

### Linux (Ubuntu/Debian):
```bash
# Install PostgreSQL
sudo apt-get update
sudo apt-get install postgresql postgresql-contrib

# Start PostgreSQL service
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database
sudo -u postgres createdb goquality
```

### Windows:
1. Download PostgreSQL from https://www.postgresql.org/download/windows/
2. Install with default settings
3. Use pgAdmin to create a database named "goquality"
4. Or use command line:
   ```cmd
   createdb -U postgres goquality
   ```

## Option 3: Use Cloud Database

You can use a cloud PostgreSQL service like:
- Supabase (free tier available)
- Railway
- Render
- AWS RDS

Update `backend/.env` with your cloud database URL.

## After Database is Running

1. **Run migrations:**
   ```bash
   cd backend
   npx prisma migrate dev --name init
   ```

2. **Verify connection:**
   ```bash
   npx prisma db pull
   ```

3. **Create initial user (optional):**
   ```bash
   # Via API
   curl -X POST http://localhost:3001/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{
       "email": "admin@goquality.com",
       "name": "Admin User",
       "password": "admin123"
     }'
   ```

## Troubleshooting

- **Connection refused**: Make sure PostgreSQL is running
- **Authentication failed**: Check username/password in DATABASE_URL
- **Database doesn't exist**: Create it first with `createdb goquality`
- **Port 5432 in use**: Change port in DATABASE_URL or stop other PostgreSQL instance



