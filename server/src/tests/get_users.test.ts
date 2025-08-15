import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { getUsers } from '../handlers/get_users';

describe('getUsers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no users exist', async () => {
    const result = await getUsers();
    expect(result).toEqual([]);
  });

  it('should fetch all users without password_hash', async () => {
    // Create test users
    const testUsers = [
      {
        username: 'admin_user',
        email: 'admin@test.com',
        password_hash: 'hashed_password_1',
        role: 'admin' as const
      },
      {
        username: 'regular_user',
        email: 'user@test.com',
        password_hash: 'hashed_password_2',
        role: 'user' as const
      }
    ];

    await db.insert(usersTable)
      .values(testUsers)
      .execute();

    const result = await getUsers();

    // Should return all users
    expect(result).toHaveLength(2);

    // Check first user
    const adminUser = result.find(user => user.username === 'admin_user');
    expect(adminUser).toBeDefined();
    expect(adminUser!.email).toEqual('admin@test.com');
    expect(adminUser!.role).toEqual('admin');
    expect(adminUser!.id).toBeDefined();
    expect(adminUser!.created_at).toBeInstanceOf(Date);
    expect(adminUser!.updated_at).toBeInstanceOf(Date);

    // Check second user
    const regularUser = result.find(user => user.username === 'regular_user');
    expect(regularUser).toBeDefined();
    expect(regularUser!.email).toEqual('user@test.com');
    expect(regularUser!.role).toEqual('user');
    expect(regularUser!.id).toBeDefined();
    expect(regularUser!.created_at).toBeInstanceOf(Date);
    expect(regularUser!.updated_at).toBeInstanceOf(Date);

    // Verify password_hash is NOT included
    result.forEach(user => {
      expect(user).not.toHaveProperty('password_hash');
    });
  });

  it('should return users in database insertion order', async () => {
    // Create test users in specific order
    const firstUser = {
      username: 'first_user',
      email: 'first@test.com',
      password_hash: 'hash1',
      role: 'user' as const
    };

    const secondUser = {
      username: 'second_user',
      email: 'second@test.com',
      password_hash: 'hash2',
      role: 'admin' as const
    };

    // Insert users one by one
    await db.insert(usersTable).values(firstUser).execute();
    await db.insert(usersTable).values(secondUser).execute();

    const result = await getUsers();

    expect(result).toHaveLength(2);
    // Verify order by checking IDs (should be ascending)
    expect(result[0].id < result[1].id).toBe(true);
    expect(result[0].username).toEqual('first_user');
    expect(result[1].username).toEqual('second_user');
  });

  it('should handle users with different roles correctly', async () => {
    const users = [
      {
        username: 'admin1',
        email: 'admin1@test.com',
        password_hash: 'hash1',
        role: 'admin' as const
      },
      {
        username: 'admin2',
        email: 'admin2@test.com',
        password_hash: 'hash2',
        role: 'admin' as const
      },
      {
        username: 'user1',
        email: 'user1@test.com',
        password_hash: 'hash3',
        role: 'user' as const
      }
    ];

    await db.insert(usersTable).values(users).execute();

    const result = await getUsers();

    expect(result).toHaveLength(3);

    const adminUsers = result.filter(user => user.role === 'admin');
    const regularUsers = result.filter(user => user.role === 'user');

    expect(adminUsers).toHaveLength(2);
    expect(regularUsers).toHaveLength(1);

    // Verify all users have proper structure
    result.forEach(user => {
      expect(user.id).toBeDefined();
      expect(user.username).toBeDefined();
      expect(user.email).toBeDefined();
      expect(['admin', 'user']).toContain(user.role);
      expect(user.created_at).toBeInstanceOf(Date);
      expect(user.updated_at).toBeInstanceOf(Date);
      expect(user).not.toHaveProperty('password_hash');
    });
  });
});