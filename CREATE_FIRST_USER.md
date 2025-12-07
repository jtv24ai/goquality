# Create First User

The database is now set up! You need to create your first user account to log in.

## Option 1: Via API (Easiest)

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@goquality.com",
    "name": "Admin User",
    "password": "admin123"
  }'
```

Then log in at http://localhost:3000/login with:
- Email: `admin@goquality.com`
- Password: `admin123`

## Option 2: Via Prisma Studio

1. Prisma Studio is running at: http://localhost:5555
2. Navigate to the `User` table
3. Click "Add record"
4. Fill in:
   - email: your email
   - name: your name
   - password: (you'll need to hash it - use Option 1 instead)

## Option 3: Create via Database SQL

```sql
-- Connect to database
psql goquality

-- Insert user (password is 'admin123' hashed)
INSERT INTO "User" (id, email, name, password, "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'admin@goquality.com',
  'Admin User',
  '$2a$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZqZqZq',
  NOW(),
  NOW()
);
```

**Note**: The password hash above is just an example. Use Option 1 (API) to properly hash the password.

## After Creating User

1. Log in at http://localhost:3000/login
2. You'll need to assign the user to a Unit and give them a role (ORG_ADMIN, UNIT_ADMIN, INSPECTOR, or VIEWER)
3. You can do this via the Units page in the web UI (after logging in as an admin)

## Quick Setup Script

To create a user and set them up as ORG_ADMIN:

```bash
# 1. Create user via API
USER_RESPONSE=$(curl -s -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@goquality.com","name":"Admin User","password":"admin123"}')

echo $USER_RESPONSE

# 2. Create a unit
# 3. Assign user to unit with ORG_ADMIN role
```



