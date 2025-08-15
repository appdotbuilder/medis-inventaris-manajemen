import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UpdateUserInput } from '../schema';
import { updateUser } from '../handlers/update_user';
import { eq } from 'drizzle-orm';


// Create test users
const createTestUser = async (username: string = 'testuser', email: string = 'test@example.com') => {
  const hashedPassword = await Bun.password.hash('password123');
  const result = await db.insert(usersTable)
    .values({
      username,
      email,
      password_hash: hashedPassword,
      role: 'user'
    })
    .returning()
    .execute();
  return result[0];
};

const createSecondUser = async () => {
  const hashedPassword = await Bun.password.hash('password456');
  const result = await db.insert(usersTable)
    .values({
      username: 'seconduser',
      email: 'second@example.com',
      password_hash: hashedPassword,
      role: 'admin'
    })
    .returning()
    .execute();
  return result[0];
};

describe('updateUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update username only', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      username: 'updateduser'
    };

    const result = await updateUser(input);

    expect(result.id).toEqual(testUser.id);
    expect(result.username).toEqual('updateduser');
    expect(result.email).toEqual(testUser.email);
    expect(result.role).toEqual(testUser.role);
    expect(result.created_at).toEqual(testUser.created_at);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > testUser.updated_at).toBe(true);
    expect('password_hash' in result).toBe(false);
  });

  it('should update email only', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      email: 'newemail@example.com'
    };

    const result = await updateUser(input);

    expect(result.id).toEqual(testUser.id);
    expect(result.username).toEqual(testUser.username);
    expect(result.email).toEqual('newemail@example.com');
    expect(result.role).toEqual(testUser.role);
    expect(result.updated_at > testUser.updated_at).toBe(true);
  });

  it('should update role only', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      role: 'admin'
    };

    const result = await updateUser(input);

    expect(result.id).toEqual(testUser.id);
    expect(result.username).toEqual(testUser.username);
    expect(result.email).toEqual(testUser.email);
    expect(result.role).toEqual('admin');
    expect(result.updated_at > testUser.updated_at).toBe(true);
  });

  it('should update password and hash it correctly', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      password: 'newpassword123'
    };

    const result = await updateUser(input);

    // Verify password was updated in database
    const dbUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, testUser.id))
      .execute();

    expect(dbUser).toHaveLength(1);
    expect(dbUser[0].password_hash).not.toEqual(testUser.password_hash);
    
    // Verify new password can be validated
    const isValidPassword = await Bun.password.verify('newpassword123', dbUser[0].password_hash);
    expect(isValidPassword).toBe(true);

    // Verify old password no longer works
    const isOldPasswordValid = await Bun.password.verify('password123', dbUser[0].password_hash);
    expect(isOldPasswordValid).toBe(false);

    // Verify response doesn't contain password_hash
    expect('password_hash' in result).toBe(false);
  });

  it('should update multiple fields at once', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      username: 'multiupdate',
      email: 'multi@example.com',
      role: 'admin',
      password: 'newmultipass'
    };

    const result = await updateUser(input);

    expect(result.username).toEqual('multiupdate');
    expect(result.email).toEqual('multi@example.com');
    expect(result.role).toEqual('admin');
    expect(result.updated_at > testUser.updated_at).toBe(true);

    // Verify password was updated in database
    const dbUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, testUser.id))
      .execute();

    const isValidPassword = await Bun.password.verify('newmultipass', dbUser[0].password_hash);
    expect(isValidPassword).toBe(true);
  });

  it('should save updates to database correctly', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      username: 'dbcheck',
      email: 'dbcheck@example.com'
    };

    await updateUser(input);

    const dbUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, testUser.id))
      .execute();

    expect(dbUser).toHaveLength(1);
    expect(dbUser[0].username).toEqual('dbcheck');
    expect(dbUser[0].email).toEqual('dbcheck@example.com');
    expect(dbUser[0].updated_at > testUser.updated_at).toBe(true);
  });

  it('should throw error when user does not exist', async () => {
    const input: UpdateUserInput = {
      id: 99999,
      username: 'nonexistent'
    };

    await expect(updateUser(input)).rejects.toThrow(/user not found/i);
  });

  it('should throw error when username already exists', async () => {
    const firstUser = await createTestUser('first', 'first@example.com');
    const secondUser = await createSecondUser();
    
    const input: UpdateUserInput = {
      id: firstUser.id,
      username: 'seconduser' // This username already exists
    };

    await expect(updateUser(input)).rejects.toThrow(/username already exists/i);
  });

  it('should throw error when email already exists', async () => {
    const firstUser = await createTestUser('first', 'first@example.com');
    const secondUser = await createSecondUser();
    
    const input: UpdateUserInput = {
      id: firstUser.id,
      email: 'second@example.com' // This email already exists
    };

    await expect(updateUser(input)).rejects.toThrow(/email already exists/i);
  });

  it('should allow user to update to their own current username', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      username: testUser.username, // Same username
      email: 'newemail@example.com'
    };

    const result = await updateUser(input);

    expect(result.username).toEqual(testUser.username);
    expect(result.email).toEqual('newemail@example.com');
  });

  it('should allow user to update to their own current email', async () => {
    const testUser = await createTestUser();
    
    const input: UpdateUserInput = {
      id: testUser.id,
      username: 'newusername',
      email: testUser.email // Same email
    };

    const result = await updateUser(input);

    expect(result.username).toEqual('newusername');
    expect(result.email).toEqual(testUser.email);
  });

  it('should handle partial updates with no changes gracefully', async () => {
    const testUser = await createTestUser();
    
    // Update with empty optional fields
    const input: UpdateUserInput = {
      id: testUser.id
    };

    const result = await updateUser(input);

    expect(result.username).toEqual(testUser.username);
    expect(result.email).toEqual(testUser.email);
    expect(result.role).toEqual(testUser.role);
    expect(result.updated_at > testUser.updated_at).toBe(true);
  });

  it('should handle conflicting username and email in single request', async () => {
    const firstUser = await createTestUser('first', 'first@example.com');
    const secondUser = await createSecondUser();
    
    const input: UpdateUserInput = {
      id: firstUser.id,
      username: 'seconduser',
      email: 'second@example.com'
    };

    await expect(updateUser(input)).rejects.toThrow(/username already exists|email already exists/i);
  });
});