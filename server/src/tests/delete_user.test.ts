import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { deleteUser } from '../handlers/delete_user';
import { eq } from 'drizzle-orm';

describe('deleteUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete an existing user', async () => {
    // Create a test user first
    const testUser = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword123',
        role: 'user'
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    // Delete the user
    const result = await deleteUser(userId);

    // Verify success response
    expect(result.success).toBe(true);

    // Verify user is removed from database
    const deletedUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    expect(deletedUser).toHaveLength(0);
  });

  it('should delete a user with admin role', async () => {
    // Create a test admin user
    const testUser = await db.insert(usersTable)
      .values({
        username: 'adminuser',
        email: 'admin@example.com',
        password_hash: 'hashedpassword123',
        role: 'admin'
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    // Delete the user
    const result = await deleteUser(userId);

    // Verify success response
    expect(result.success).toBe(true);

    // Verify user is removed from database
    const deletedUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    expect(deletedUser).toHaveLength(0);
  });

  it('should throw error when user does not exist', async () => {
    const nonExistentUserId = 99999;

    await expect(deleteUser(nonExistentUserId))
      .rejects
      .toThrow(/User with ID 99999 not found/i);
  });

  it('should not affect other users when deleting one user', async () => {
    // Create multiple test users
    const user1 = await db.insert(usersTable)
      .values({
        username: 'user1',
        email: 'user1@example.com',
        password_hash: 'hashedpassword123',
        role: 'user'
      })
      .returning()
      .execute();

    const user2 = await db.insert(usersTable)
      .values({
        username: 'user2',
        email: 'user2@example.com',
        password_hash: 'hashedpassword123',
        role: 'admin'
      })
      .returning()
      .execute();

    const userId1 = user1[0].id;
    const userId2 = user2[0].id;

    // Delete only the first user
    const result = await deleteUser(userId1);

    expect(result.success).toBe(true);

    // Verify first user is deleted
    const deletedUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId1))
      .execute();

    expect(deletedUser).toHaveLength(0);

    // Verify second user still exists
    const remainingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId2))
      .execute();

    expect(remainingUser).toHaveLength(1);
    expect(remainingUser[0].username).toBe('user2');
    expect(remainingUser[0].email).toBe('user2@example.com');
    expect(remainingUser[0].role).toBe('admin');
  });

  it('should handle deletion of user with special characters in data', async () => {
    // Create a test user with special characters
    const testUser = await db.insert(usersTable)
      .values({
        username: 'user_with-special.chars',
        email: 'special+test@example-domain.com',
        password_hash: 'hash@#$%^&*()123',
        role: 'user'
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    // Delete the user
    const result = await deleteUser(userId);

    expect(result.success).toBe(true);

    // Verify user is removed
    const deletedUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    expect(deletedUser).toHaveLength(0);
  });
});