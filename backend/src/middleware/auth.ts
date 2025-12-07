import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
  userUnits?: Array<{ unitId: string; role: string }>;
  isOrgAdmin?: boolean;
}

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export const authenticateToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    res.status(401).json({ success: false, error: 'Access token required' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    req.userId = decoded.userId;

    // Load user's unit assignments
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        units: {
          include: {
            unit: true,
          },
        },
      },
    });

    if (!user) {
      res.status(401).json({ success: false, error: 'User not found' });
      return;
    }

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
    console.error('Auth error:', error);
    res.status(403).json({ success: false, error: 'Invalid or expired token' });
  }
};

export const requireRole = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.userRole) {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }

    if (!roles.includes(req.userRole)) {
      res.status(403).json({ success: false, error: 'Insufficient permissions' });
      return;
    }

    next();
  };
};

// Helper to get accessible unit IDs for a user
export async function getAccessibleUnitIds(userId: string): Promise<string[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      units: true,
    },
  });

  if (!user) return [];

  // If org admin, return all unit IDs
  const isOrgAdmin = user.units.some(uu => uu.role === 'ORG_ADMIN');
  if (isOrgAdmin) {
    const allUnits = await prisma.unit.findMany({
      select: { id: true },
    });
    return allUnits.map(u => u.id);
  }

  // Otherwise, return only assigned unit IDs
  return user.units.map(uu => uu.unitId);
}

// Helper to check if user has access to a specific unit
export async function hasUnitAccess(
  userId: string,
  unitId: string,
  allowedRoles?: string[]
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      units: true,
    },
  });

  if (!user) return false;

  // Org admins have access to all units
  const isOrgAdmin = user.units.some(uu => uu.role === 'ORG_ADMIN');
  if (isOrgAdmin) return true;

  // Check if user is assigned to this unit
  const userUnit = user.units.find(uu => uu.unitId === unitId);
  if (!userUnit) return false;

  // If specific roles required, check role
  if (allowedRoles) {
    return allowedRoles.includes(userUnit.role);
  }

  return true;
}

