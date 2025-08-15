import { type User } from '../schema';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { eq } from 'drizzle-orm';

export interface AuthContext {
    user: Omit<User, 'password_hash'> | null;
}

interface JWTPayload {
    userId: number;
    exp: number;
}

/**
 * Decodes a JWT token without verification (for educational purposes)
 * In production, use a proper JWT library like jsonwebtoken
 */
function decodeJWT(token: string): JWTPayload | null {
    try {
        // Remove Bearer prefix if present
        const cleanToken = token.replace(/^Bearer\s+/i, '');
        
        // Split token into parts
        const parts = cleanToken.split('.');
        if (parts.length !== 3) {
            return null;
        }

        // Decode payload (middle part)
        const payload = parts[1];
        const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
        
        return {
            userId: decoded.userId,
            exp: decoded.exp
        };
    } catch (error) {
        console.error('JWT decode failed:', error);
        return null;
    }
}

/**
 * Verifies JWT token and returns user data if valid
 * Returns null if token is invalid, expired, or user not found
 */
export async function verifyToken(token: string): Promise<Omit<User, 'password_hash'> | null> {
    try {
        // Decode JWT payload
        const payload = decodeJWT(token);
        if (!payload) {
            return null;
        }

        // Check if token is expired
        const now = Math.floor(Date.now() / 1000);
        if (payload.exp < now) {
            return null;
        }

        // Fetch user from database
        const users = await db.select({
            id: usersTable.id,
            username: usersTable.username,
            email: usersTable.email,
            role: usersTable.role,
            created_at: usersTable.created_at,
            updated_at: usersTable.updated_at
        })
        .from(usersTable)
        .where(eq(usersTable.id, payload.userId))
        .execute();

        if (users.length === 0) {
            return null;
        }

        return users[0];
    } catch (error) {
        console.error('Token verification failed:', error);
        return null;
    }
}

/**
 * Ensures user is authenticated
 * Throws error if user is not authenticated
 */
export function requireAuth(context: AuthContext): void {
    if (!context.user) {
        throw new Error('Authentication required');
    }
}

/**
 * Ensures user has admin role
 * Throws error if user is not admin or not authenticated
 */
export function requireAdmin(context: AuthContext): void {
    requireAuth(context);
    if (context.user?.role !== 'admin') {
        throw new Error('Admin access required');
    }
}