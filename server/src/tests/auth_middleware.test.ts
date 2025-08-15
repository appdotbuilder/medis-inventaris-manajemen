import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { verifyToken, requireAuth, requireAdmin, type AuthContext } from '../handlers/auth_middleware';

// Helper function to create base64 encoded JWT payload
function createMockJWT(payload: any): string {
    const header = { alg: 'HS256', typ: 'JWT' };
    const headerEncoded = btoa(JSON.stringify(header));
    const payloadEncoded = btoa(JSON.stringify(payload));
    const signature = 'mock-signature';
    
    return `${headerEncoded}.${payloadEncoded}.${signature}`;
}

// Test data
const testUser = {
    username: 'testuser',
    email: 'test@example.com',
    password_hash: 'hashedpassword123',
    role: 'user' as const
};

const testAdmin = {
    username: 'adminuser',
    email: 'admin@example.com',
    password_hash: 'hashedpassword123',
    role: 'admin' as const
};

describe('verifyToken', () => {
    beforeEach(createDB);
    afterEach(resetDB);

    it('should return null for malformed token', async () => {
        const result = await verifyToken('invalid-token');
        expect(result).toBeNull();
    });

    it('should return null for token with wrong number of parts', async () => {
        const result = await verifyToken('header.payload');
        expect(result).toBeNull();
    });

    it('should return null for expired token', async () => {
        // Create user first
        const users = await db.insert(usersTable)
            .values(testUser)
            .returning()
            .execute();
        
        const userId = users[0].id;

        // Create expired token (exp in the past)
        const expiredPayload = {
            userId,
            exp: Math.floor(Date.now() / 1000) - 3600 // 1 hour ago
        };
        
        const expiredToken = createMockJWT(expiredPayload);
        const result = await verifyToken(expiredToken);
        
        expect(result).toBeNull();
    });

    it('should return null for token with non-existent user', async () => {
        const payload = {
            userId: 99999, // Non-existent user ID
            exp: Math.floor(Date.now() / 1000) + 3600 // 1 hour from now
        };
        
        const token = createMockJWT(payload);
        const result = await verifyToken(token);
        
        expect(result).toBeNull();
    });

    it('should return user data for valid token', async () => {
        // Create user first
        const users = await db.insert(usersTable)
            .values(testUser)
            .returning()
            .execute();
        
        const userId = users[0].id;

        // Create valid token
        const payload = {
            userId,
            exp: Math.floor(Date.now() / 1000) + 3600 // 1 hour from now
        };
        
        const token = createMockJWT(payload);
        const result = await verifyToken(token);
        
        expect(result).toBeDefined();
        expect(result?.id).toBe(userId);
        expect(result?.username).toBe('testuser');
        expect(result?.email).toBe('test@example.com');
        expect(result?.role).toBe('user');
        expect(result?.created_at).toBeInstanceOf(Date);
        expect(result?.updated_at).toBeInstanceOf(Date);
        
        // Should not include password_hash
        expect((result as any).password_hash).toBeUndefined();
    });

    it('should handle Bearer token prefix', async () => {
        // Create user first
        const users = await db.insert(usersTable)
            .values(testUser)
            .returning()
            .execute();
        
        const userId = users[0].id;

        // Create valid token with Bearer prefix
        const payload = {
            userId,
            exp: Math.floor(Date.now() / 1000) + 3600
        };
        
        const baseToken = createMockJWT(payload);
        const bearerToken = `Bearer ${baseToken}`;
        const result = await verifyToken(bearerToken);
        
        expect(result).toBeDefined();
        expect(result?.id).toBe(userId);
        expect(result?.username).toBe('testuser');
    });

    it('should handle case-insensitive Bearer prefix', async () => {
        // Create user first
        const users = await db.insert(usersTable)
            .values(testUser)
            .returning()
            .execute();
        
        const userId = users[0].id;

        // Create valid token with lowercase bearer prefix
        const payload = {
            userId,
            exp: Math.floor(Date.now() / 1000) + 3600
        };
        
        const baseToken = createMockJWT(payload);
        const bearerToken = `bearer ${baseToken}`;
        const result = await verifyToken(bearerToken);
        
        expect(result).toBeDefined();
        expect(result?.id).toBe(userId);
    });
});

describe('requireAuth', () => {
    it('should not throw for authenticated user', () => {
        const context: AuthContext = {
            user: {
                id: 1,
                username: 'testuser',
                email: 'test@example.com',
                role: 'user',
                created_at: new Date(),
                updated_at: new Date()
            }
        };

        expect(() => requireAuth(context)).not.toThrow();
    });

    it('should throw for unauthenticated user', () => {
        const context: AuthContext = {
            user: null
        };

        expect(() => requireAuth(context)).toThrow('Authentication required');
    });

    it('should not throw for admin user', () => {
        const context: AuthContext = {
            user: {
                id: 1,
                username: 'adminuser',
                email: 'admin@example.com',
                role: 'admin',
                created_at: new Date(),
                updated_at: new Date()
            }
        };

        expect(() => requireAuth(context)).not.toThrow();
    });
});

describe('requireAdmin', () => {
    it('should not throw for admin user', () => {
        const context: AuthContext = {
            user: {
                id: 1,
                username: 'adminuser',
                email: 'admin@example.com',
                role: 'admin',
                created_at: new Date(),
                updated_at: new Date()
            }
        };

        expect(() => requireAdmin(context)).not.toThrow();
    });

    it('should throw for regular user', () => {
        const context: AuthContext = {
            user: {
                id: 1,
                username: 'testuser',
                email: 'test@example.com',
                role: 'user',
                created_at: new Date(),
                updated_at: new Date()
            }
        };

        expect(() => requireAdmin(context)).toThrow('Admin access required');
    });

    it('should throw for unauthenticated user', () => {
        const context: AuthContext = {
            user: null
        };

        expect(() => requireAdmin(context)).toThrow('Authentication required');
    });
});

describe('Integration tests', () => {
    beforeEach(createDB);
    afterEach(resetDB);

    it('should create complete authentication flow', async () => {
        // Create users
        const users = await db.insert(usersTable)
            .values([testUser, testAdmin])
            .returning()
            .execute();
        
        const regularUserId = users.find(u => u.role === 'user')?.id!;
        const adminUserId = users.find(u => u.role === 'admin')?.id!;

        // Create tokens
        const regularUserPayload = {
            userId: regularUserId,
            exp: Math.floor(Date.now() / 1000) + 3600
        };
        const adminUserPayload = {
            userId: adminUserId,
            exp: Math.floor(Date.now() / 1000) + 3600
        };

        const regularToken = createMockJWT(regularUserPayload);
        const adminToken = createMockJWT(adminUserPayload);

        // Verify tokens and create contexts
        const regularUser = await verifyToken(regularToken);
        const adminUser = await verifyToken(adminToken);

        const regularContext: AuthContext = { user: regularUser };
        const adminContext: AuthContext = { user: adminUser };

        // Test regular user permissions
        expect(() => requireAuth(regularContext)).not.toThrow();
        expect(() => requireAdmin(regularContext)).toThrow('Admin access required');

        // Test admin user permissions
        expect(() => requireAuth(adminContext)).not.toThrow();
        expect(() => requireAdmin(adminContext)).not.toThrow();

        // Verify user data integrity
        expect(regularUser?.role).toBe('user');
        expect(adminUser?.role).toBe('admin');
        expect(regularUser?.username).toBe('testuser');
        expect(adminUser?.username).toBe('adminuser');
    });
});