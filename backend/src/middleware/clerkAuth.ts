import { Request, Response, NextFunction } from 'express';
import { clerkClient } from '@clerk/clerk-sdk-node';
import { prisma } from '../index';
import { AuthRequest } from './auth';

const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;

if (!CLERK_SECRET_KEY) {
  console.warn('CLERK_SECRET_KEY not set. Clerk authentication will be disabled.');
}

/**
 * Middleware to authenticate requests using Clerk
 * Verifies the Clerk session token and syncs user with database
 * Expects a Clerk session token in the Authorization header
 */
export const authenticateClerk = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!CLERK_SECRET_KEY) {
    res.status(500).json({ 
      success: false, 
      error: 'Clerk authentication not configured' 
    });
    return;
  }

  try {
    // Get the session token from Authorization header
    const authHeader = req.headers['authorization'];
    const sessionToken = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!sessionToken) {
      res.status(401).json({ 
        success: false, 
        error: 'Authorization token required' 
      });
      return;
    }

    // Verify the session token with Clerk
    const session = await clerkClient.sessions.verifySession(sessionToken);
    
    if (!session || !session.userId) {
      res.status(401).json({ 
        success: false, 
        error: 'Invalid or expired session' 
      });
      return;
    }

    const clerkId = session.userId;

    // Get or create user in database
    let user = await prisma.user.findUnique({
      where: { clerkId },
      include: {
        units: {
          include: {
            unit: true,
          },
        },
      },
    });

    // If user doesn't exist, try to find by email and link Clerk ID
    if (!user) {
      // Get user details from Clerk
      const clerkUser = await clerkClient.users.getUser(clerkId);
      
      if (clerkUser.emailAddresses && clerkUser.emailAddresses.length > 0) {
        const email = clerkUser.emailAddresses[0].emailAddress;
        
        // Try to find existing user by email
        const existingUser = await prisma.user.findUnique({
          where: { email },
          include: {
            units: {
              include: {
                unit: true,
              },
            },
          },
        });

        if (existingUser) {
          // Link Clerk ID to existing user
          user = await prisma.user.update({
            where: { id: existingUser.id },
            data: { clerkId },
            include: {
              units: {
                include: {
                  unit: true,
                },
              },
            },
          });
        } else {
          // Create new user from Clerk data
          user = await prisma.user.create({
            data: {
              clerkId,
              email,
              name: clerkUser.firstName && clerkUser.lastName
                ? `${clerkUser.firstName} ${clerkUser.lastName}`
                : clerkUser.firstName || clerkUser.username || email.split('@')[0],
            },
            include: {
              units: {
                include: {
                  unit: true,
                },
              },
            },
          });
        }
      } else {
        res.status(401).json({ 
          success: false, 
          error: 'User email not found in Clerk' 
        });
        return;
      }
    }

    // Set user info on request
    req.userId = user.id;
    req.userUnits = user.units.map(uu => ({
      unitId: uu.unitId,
      role: uu.role,
    }));

    // Check if user is org admin
    req.isOrgAdmin = user.units.some(uu => uu.role === 'ORG_ADMIN');

    // Set primary role (highest role across all units)
    const roles = user.units.map(uu => uu.role);
    if (roles.includes('ORG_ADMIN')) {
      req.userRole = 'ORG_ADMIN';
    } else if (roles.includes('UNIT_ADMIN')) {
      req.userRole = 'UNIT_ADMIN';
    } else if (roles.includes('INSPECTOR')) {
      req.userRole = 'INSPECTOR';
    } else if (roles.length > 0) {
      req.userRole = 'VIEWER';
    } else {
      // User has no unit assignments - still allow authentication but with limited access
      req.userRole = 'VIEWER';
    }

    next();
  } catch (error) {
    console.error('Clerk auth error:', error);
    res.status(403).json({ 
      success: false, 
      error: 'Invalid or expired token' 
    });
  }
};

/**
 * Webhook handler for Clerk events (user.created, user.updated, user.deleted)
 * Note: In production, you should verify the webhook signature using CLERK_WEBHOOK_SECRET
 */
export const handleClerkWebhook = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // Verify webhook signature in production
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    if (webhookSecret) {
      // TODO: Add webhook signature verification
      // const svixHeaders = req.headers;
      // const payload = JSON.stringify(req.body);
      // const wh = new Webhook(webhookSecret);
      // const evt = wh.verify(payload, svixHeaders);
    }

    const { type, data } = req.body;

    switch (type) {
      case 'user.created':
        await handleUserCreated(data);
        break;
      case 'user.updated':
        await handleUserUpdated(data);
        break;
      case 'user.deleted':
        await handleUserDeleted(data);
        break;
      default:
        console.log(`Unhandled webhook event: ${type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Webhook processing failed' 
    });
  }
};

async function handleUserCreated(data: any) {
  const { id: clerkId, email_addresses, first_name, last_name, username } = data;
  
  if (!email_addresses || email_addresses.length === 0) {
    console.warn('User created without email:', clerkId);
    return;
  }

  const email = email_addresses[0].email_address;
  const name = first_name && last_name
    ? `${first_name} ${last_name}`
    : first_name || username || email.split('@')[0];

  // Check if user already exists
  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing) {
    // Link Clerk ID to existing user
    await prisma.user.update({
      where: { id: existing.id },
      data: { clerkId },
    });
  } else {
    // Create new user
    await prisma.user.create({
      data: {
        clerkId,
        email,
        name,
      },
    });
  }
}

async function handleUserUpdated(data: any) {
  const { id: clerkId, email_addresses, first_name, last_name, username } = data;
  
  const user = await prisma.user.findUnique({
    where: { clerkId },
  });

  if (!user) {
    console.warn('User updated but not found in database:', clerkId);
    return;
  }

  const email = email_addresses?.[0]?.email_address || user.email;
  const name = first_name && last_name
    ? `${first_name} ${last_name}`
    : first_name || username || email.split('@')[0];

  await prisma.user.update({
    where: { id: user.id },
    data: {
      email,
      name,
    },
  });
}

async function handleUserDeleted(data: any) {
  const { id: clerkId } = data;
  
  const user = await prisma.user.findUnique({
    where: { clerkId },
  });

  if (user) {
    // Option 1: Delete user (cascade will handle related data)
    // await prisma.user.delete({ where: { id: user.id } });
    
    // Option 2: Just remove Clerk ID (keep user for historical data)
    await prisma.user.update({
      where: { id: user.id },
      data: { clerkId: null },
    });
  }
}

