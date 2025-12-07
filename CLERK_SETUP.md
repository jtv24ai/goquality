# Clerk User Management Setup Guide

This guide explains how to set up Clerk for user management in GOQuality.

## Prerequisites

1. Create a Clerk account at https://clerk.com
2. Create a new application in the Clerk Dashboard

## Environment Variables

### Backend (.env)

Add the following to `backend/.env`:

```env
CLERK_SECRET_KEY=sk_test_... # Get from Clerk Dashboard > API Keys
CLERK_WEBHOOK_SECRET=whsec_... # Get from Clerk Dashboard > Webhooks
```

### Frontend (.env.local)

Add the following to `web/.env.local`:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_... # Get from Clerk Dashboard
CLERK_SECRET_KEY=sk_test_... # Same as backend
```

## Database Migration

Run the migration to add the `clerkId` field to the User model:

```bash
cd backend
npx prisma migrate dev --name add_clerk_id
npx prisma generate
```

## Clerk Dashboard Configuration

### 1. Configure Authentication Methods

In Clerk Dashboard > User & Authentication:
- Enable Email/Password authentication
- Optionally enable social logins (Google, GitHub, etc.)

### 2. Set Up Webhooks

1. Go to Clerk Dashboard > Webhooks
2. Create a new webhook endpoint: `https://your-domain.com/api/webhooks/clerk`
3. Subscribe to events:
   - `user.created`
   - `user.updated`
   - `user.deleted`
4. Copy the webhook signing secret to `CLERK_WEBHOOK_SECRET` in backend `.env`

### 3. Configure Redirect URLs

In Clerk Dashboard > Paths:
- Sign-in path: `/login`
- Sign-up path: `/sign-up`
- After sign-in: `/`
- After sign-up: `/`

## Migration from JWT to Clerk

The system supports both authentication methods during migration:

1. **Existing users**: Can continue using email/password login (JWT)
2. **New users**: Will use Clerk authentication
3. **Automatic linking**: When a Clerk user signs in with an email that matches an existing user, the accounts are automatically linked

## Using Clerk in Components

### Get Current User

```typescript
import { useUser } from '@clerk/nextjs';

function MyComponent() {
  const { user, isLoaded } = useUser();
  
  if (!isLoaded) return <div>Loading...</div>;
  
  return <div>Hello, {user?.firstName}!</div>;
}
```

### Get Session Token for API Calls

```typescript
import { useAuth } from '@clerk/nextjs';

function MyComponent() {
  const { getToken } = useAuth();
  
  const callAPI = async () => {
    const token = await getToken();
    // Use token in API call
  };
}
```

### Protect Routes

Routes are automatically protected by the middleware. To make a route public, add it to `web/middleware.ts`:

```typescript
export default authMiddleware({
  publicRoutes: ['/login', '/sign-up', '/api/public'],
});
```

## Backend Authentication

The backend now supports both authentication methods:

1. **Clerk Authentication**: Use `authenticateClerk` middleware
2. **JWT Authentication**: Use `authenticateToken` middleware (for backward compatibility)

To use Clerk authentication on a route:

```typescript
import { authenticateClerk } from '../middleware/clerkAuth';

router.get('/protected', authenticateClerk, async (req, res) => {
  // req.userId is set by the middleware
  // req.userRole, req.userUnits, req.isOrgAdmin are also available
});
```

## User Sync

Users are automatically synced between Clerk and the database:

1. **On Sign Up**: Webhook creates user in database
2. **On Sign In**: Middleware syncs user if not exists
3. **On Update**: Webhook updates user in database
4. **On Delete**: Webhook removes Clerk ID (keeps user for historical data)

## Troubleshooting

### "Clerk authentication not configured"
- Check that `CLERK_SECRET_KEY` is set in backend `.env`
- Restart the backend server

### "Invalid or expired token"
- Check that `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set in frontend `.env.local`
- Clear browser cache and cookies
- Check Clerk Dashboard for any configuration issues

### Webhooks not working
- Verify webhook URL is accessible
- Check webhook secret matches `CLERK_WEBHOOK_SECRET`
- Check Clerk Dashboard > Webhooks for delivery logs

## Next Steps

1. Complete the environment variable setup
2. Run the database migration
3. Configure Clerk Dashboard settings
4. Test authentication flows
5. Gradually migrate existing users to Clerk (optional)

