import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput } from '../schema';
import { loginUser } from '../handlers/auth_login';
import { createHash } from 'crypto';

// Simple password hashing function to match handler implementation
function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex');
}

// Simple token decoder for testing
function decodeToken(token: string): any {
  try {
    return JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

// Test user data
const testUserData = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'testpassword123',
  role: 'user' as const
};

const adminUserData = {
  username: 'adminuser',
  email: 'admin@example.com',
  password: 'adminpassword123',
  role: 'admin' as const
};

describe('loginUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should authenticate user with correct credentials', async () => {
    // Create test user
    const hashedPassword = hashPassword(testUserData.password);
    const insertResult = await db.insert(usersTable)
      .values({
        username: testUserData.username,
        email: testUserData.email,
        password_hash: hashedPassword,
        role: testUserData.role
      })
      .returning()
      .execute();

    const testUser = insertResult[0];

    const loginInput: LoginInput = {
      username: testUserData.username,
      password: testUserData.password
    };

    const result = await loginUser(loginInput);

    // Verify user data
    expect(result.user.id).toEqual(testUser.id);
    expect(result.user.username).toEqual(testUserData.username);
    expect(result.user.email).toEqual(testUserData.email);
    expect(result.user.role).toEqual(testUserData.role);
    expect(result.user.created_at).toBeInstanceOf(Date);
    expect(result.user.updated_at).toBeInstanceOf(Date);

    // Verify token exists and is valid
    expect(result.token).toBeDefined();
    expect(typeof result.token).toBe('string');

    // Verify token structure
    const decoded = decodeToken(result.token);
    expect(decoded).not.toBeNull();
    expect(decoded.userId).toEqual(testUser.id);
    expect(decoded.username).toEqual(testUserData.username);
    expect(decoded.role).toEqual(testUserData.role);
    expect(decoded.iss).toEqual('medical-equipment-system');
    expect(decoded.exp).toBeGreaterThan(Date.now());
  });

  it('should authenticate admin user with correct credentials', async () => {
    // Create test admin user
    const hashedPassword = hashPassword(adminUserData.password);
    const insertResult = await db.insert(usersTable)
      .values({
        username: adminUserData.username,
        email: adminUserData.email,
        password_hash: hashedPassword,
        role: adminUserData.role
      })
      .returning()
      .execute();

    const testAdmin = insertResult[0];

    const loginInput: LoginInput = {
      username: adminUserData.username,
      password: adminUserData.password
    };

    const result = await loginUser(loginInput);

    // Verify admin user data
    expect(result.user.id).toEqual(testAdmin.id);
    expect(result.user.username).toEqual(adminUserData.username);
    expect(result.user.role).toEqual('admin');
    expect(result.token).toBeDefined();

    // Verify admin role in token
    const decoded = decodeToken(result.token);
    expect(decoded.role).toEqual('admin');
  });

  it('should reject login with non-existent username', async () => {
    const loginInput: LoginInput = {
      username: 'nonexistentuser',
      password: 'anypassword'
    };

    await expect(loginUser(loginInput)).rejects.toThrow(/invalid credentials/i);
  });

  it('should reject login with incorrect password', async () => {
    // Create test user
    const hashedPassword = hashPassword(testUserData.password);
    await db.insert(usersTable)
      .values({
        username: testUserData.username,
        email: testUserData.email,
        password_hash: hashedPassword,
        role: testUserData.role
      })
      .execute();

    const loginInput: LoginInput = {
      username: testUserData.username,
      password: 'wrongpassword'
    };

    await expect(loginUser(loginInput)).rejects.toThrow(/invalid credentials/i);
  });

  it('should not return password hash in response', async () => {
    // Create test user
    const hashedPassword = hashPassword(testUserData.password);
    await db.insert(usersTable)
      .values({
        username: testUserData.username,
        email: testUserData.email,
        password_hash: hashedPassword,
        role: testUserData.role
      })
      .execute();

    const loginInput: LoginInput = {
      username: testUserData.username,
      password: testUserData.password
    };

    const result = await loginUser(loginInput);

    // Verify password hash is not included in response
    expect((result.user as any).password_hash).toBeUndefined();
  });

  it('should handle case-sensitive username matching', async () => {
    // Create test user with specific case
    const hashedPassword = hashPassword(testUserData.password);
    await db.insert(usersTable)
      .values({
        username: 'TestUser',
        email: testUserData.email,
        password_hash: hashedPassword,
        role: testUserData.role
      })
      .execute();

    // Try login with different case
    const loginInput: LoginInput = {
      username: 'testuser', // lowercase
      password: testUserData.password
    };

    await expect(loginUser(loginInput)).rejects.toThrow(/invalid credentials/i);
  });

  it('should handle multiple users correctly', async () => {
    // Create multiple test users
    const user1Password = hashPassword('password1');
    const user2Password = hashPassword('password2');

    await db.insert(usersTable)
      .values([
        {
          username: 'user1',
          email: 'user1@example.com',
          password_hash: user1Password,
          role: 'user'
        },
        {
          username: 'user2',
          email: 'user2@example.com',
          password_hash: user2Password,
          role: 'admin'
        }
      ])
      .execute();

    // Login as first user
    const result1 = await loginUser({
      username: 'user1',
      password: 'password1'
    });

    expect(result1.user.username).toEqual('user1');
    expect(result1.user.role).toEqual('user');

    // Login as second user
    const result2 = await loginUser({
      username: 'user2',
      password: 'password2'
    });

    expect(result2.user.username).toEqual('user2');
    expect(result2.user.role).toEqual('admin');

    // Tokens should be different
    expect(result1.token).not.toEqual(result2.token);
  });

  it('should generate tokens with proper expiration', async () => {
    // Create test user
    const hashedPassword = hashPassword(testUserData.password);
    await db.insert(usersTable)
      .values({
        username: testUserData.username,
        email: testUserData.email,
        password_hash: hashedPassword,
        role: testUserData.role
      })
      .execute();

    const result = await loginUser({
      username: testUserData.username,
      password: testUserData.password
    });

    const decoded = decodeToken(result.token);
    
    // Token should expire in about 24 hours (with some tolerance)
    const now = Date.now();
    const expectedExpiry = now + (24 * 60 * 60 * 1000);
    const actualExpiry = decoded.exp;
    
    expect(actualExpiry).toBeGreaterThan(now);
    expect(actualExpiry).toBeLessThanOrEqual(expectedExpiry + 1000); // Allow 1 second tolerance
  });
});