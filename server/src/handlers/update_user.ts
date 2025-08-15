import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UpdateUserInput, type User } from '../schema';
import { eq, and, ne, or } from 'drizzle-orm';


export async function updateUser(input: UpdateUserInput): Promise<Omit<User, 'password_hash'>> {
  try {
    // First, verify the user exists
    const existingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.id))
      .execute();

    if (existingUser.length === 0) {
      throw new Error('User not found');
    }

    // Check for unique constraints if username or email are being updated
    if (input.username || input.email) {
      const conditions = [];
      
      if (input.username) {
        conditions.push(eq(usersTable.username, input.username));
      }
      
      if (input.email) {
        conditions.push(eq(usersTable.email, input.email));
      }

      // Check for conflicts with other users (exclude current user)
      const conflictingUsers = await db.select()
        .from(usersTable)
        .where(
          and(
            ne(usersTable.id, input.id),
            or(...conditions)
          )
        )
        .execute();

      if (conflictingUsers.length > 0) {
        const conflictingUser = conflictingUsers[0];
        if (input.username && conflictingUser.username === input.username) {
          throw new Error('Username already exists');
        }
        if (input.email && conflictingUser.email === input.email) {
          throw new Error('Email already exists');
        }
      }
    }

    // Prepare update values
    const updateValues: any = {
      updated_at: new Date()
    };

    if (input.username !== undefined) {
      updateValues.username = input.username;
    }

    if (input.email !== undefined) {
      updateValues.email = input.email;
    }

    if (input.role !== undefined) {
      updateValues.role = input.role;
    }

    // Hash password if provided
    if (input.password !== undefined) {
      updateValues.password_hash = await Bun.password.hash(input.password);
    }

    // Update the user
    const result = await db.update(usersTable)
      .set(updateValues)
      .where(eq(usersTable.id, input.id))
      .returning()
      .execute();

    const updatedUser = result[0];

    // Return user without password_hash
    return {
      id: updatedUser.id,
      username: updatedUser.username,
      email: updatedUser.email,
      role: updatedUser.role,
      created_at: updatedUser.created_at,
      updated_at: updatedUser.updated_at
    };
  } catch (error) {
    console.error('User update failed:', error);
    throw error;
  }
}