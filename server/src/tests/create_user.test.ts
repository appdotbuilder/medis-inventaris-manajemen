import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { createUser } from '../handlers/create_user';
import { eq } from 'drizzle-orm';
import { pbkdf2Sync } from 'crypto';

// Helper function to verify password hash
const verifyPassword = (password: string, storedHash: string): boolean => {
  const [salt, hash] = storedHash.split(':');
  const verifyHash = pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return hash === verifyHash;
};

// Test input for creating a user
const testUserInput: CreateUserInput = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'password123',
  role: 'user'
};

const testAdminInput: CreateUserInput = {
  username: 'admin',
  email: 'admin@example.com',
  password: 'adminpassword',
  role: 'admin'
};

describe('createUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a user successfully', async () => {
    const result = await createUser(testUserInput);

    // Verify returned user data
    expect(result.username).toEqual('testuser');
    expect(result.email).toEqual('test@example.com');
    expect(result.role).toEqual('user');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    
    // Ensure password_hash is not returned
    expect((result as any).password_hash).toBeUndefined();
  });

  it('should create an admin user successfully', async () => {
    const result = await createUser(testAdminInput);

    expect(result.username).toEqual('admin');
    expect(result.email).toEqual('admin@example.com');
    expect(result.role).toEqual('admin');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save user to database with hashed password', async () => {
    const result = await createUser(testUserInput);

    // Query the database to verify user was saved
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    const savedUser = users[0];
    
    expect(savedUser.username).toEqual('testuser');
    expect(savedUser.email).toEqual('test@example.com');
    expect(savedUser.role).toEqual('user');
    expect(savedUser.password_hash).toBeDefined();
    expect(savedUser.password_hash).not.toEqual('password123'); // Should be hashed
    expect(savedUser.created_at).toBeInstanceOf(Date);
    expect(savedUser.updated_at).toBeInstanceOf(Date);
    
    // Verify password was properly hashed
    const isPasswordValid = verifyPassword('password123', savedUser.password_hash);
    expect(isPasswordValid).toBe(true);
  });

  it('should reject duplicate username', async () => {
    // Create first user
    await createUser(testUserInput);

    // Try to create another user with same username but different email
    const duplicateUsernameInput: CreateUserInput = {
      username: 'testuser', // Same username
      email: 'different@example.com',
      password: 'password456',
      role: 'user'
    };

    await expect(createUser(duplicateUsernameInput))
      .rejects
      .toThrow(/username already exists/i);
  });

  it('should reject duplicate email', async () => {
    // Create first user
    await createUser(testUserInput);

    // Try to create another user with same email but different username
    const duplicateEmailInput: CreateUserInput = {
      username: 'differentuser',
      email: 'test@example.com', // Same email
      password: 'password456',
      role: 'user'
    };

    await expect(createUser(duplicateEmailInput))
      .rejects
      .toThrow(/email already exists/i);
  });

  it('should handle multiple users with different credentials', async () => {
    // Create first user
    const user1 = await createUser(testUserInput);
    
    // Create second user with different credentials
    const user2Input: CreateUserInput = {
      username: 'seconduser',
      email: 'second@example.com',
      password: 'password789',
      role: 'admin'
    };
    const user2 = await createUser(user2Input);

    // Verify both users exist in database
    const allUsers = await db.select()
      .from(usersTable)
      .execute();

    expect(allUsers).toHaveLength(2);
    
    // Verify user IDs are different
    expect(user1.id).not.toEqual(user2.id);
    
    // Verify both users have correct data
    const usernames = allUsers.map(u => u.username);
    expect(usernames).toContain('testuser');
    expect(usernames).toContain('seconduser');
  });

  it('should properly hash different passwords', async () => {
    const user1 = await createUser(testUserInput);
    
    const user2Input: CreateUserInput = {
      username: 'user2',
      email: 'user2@example.com',
      password: 'differentpassword',
      role: 'user'
    };
    const user2 = await createUser(user2Input);

    // Get both users from database
    const users = await db.select()
      .from(usersTable)
      .execute();

    expect(users).toHaveLength(2);
    
    // Verify passwords are different hashes
    const user1Hash = users.find(u => u.id === user1.id)?.password_hash;
    const user2Hash = users.find(u => u.id === user2.id)?.password_hash;
    
    expect(user1Hash).toBeDefined();
    expect(user2Hash).toBeDefined();
    expect(user1Hash).not.toEqual(user2Hash);
    
    // Verify each password validates correctly
    expect(verifyPassword('password123', user1Hash!)).toBe(true);
    expect(verifyPassword('differentpassword', user2Hash!)).toBe(true);
    
    // Verify cross-validation fails
    expect(verifyPassword('password123', user2Hash!)).toBe(false);
    expect(verifyPassword('differentpassword', user1Hash!)).toBe(false);
  });
});