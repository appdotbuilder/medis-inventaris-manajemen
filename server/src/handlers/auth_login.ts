import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput, type AuthResponse } from '../schema';
import { eq } from 'drizzle-orm';
import { createHash, randomBytes } from 'crypto';

// Simple password hashing function using Node.js crypto
function hashPassword(password: string, salt: string): string {
  return createHash('sha256').update(password + salt).digest('hex');
}

// Simple token generation function
function generateToken(userId: number, username: string, role: string): string {
  const payload = {
    userId,
    username,
    role,
    exp: Date.now() + (24 * 60 * 60 * 1000), // 24 hours from now
    iss: 'medical-equipment-system'
  };
  
  // Simple base64 encoding of payload (in production, use proper JWT library)
  return Buffer.from(JSON.stringify(payload)).toString('base64');
}

export const loginUser = async (input: LoginInput): Promise<AuthResponse> => {
  try {
    // Find user by username
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.username, input.username))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid credentials');
    }

    const user = users[0];

    // For this implementation, we'll assume passwords are stored as simple hashes
    // In a real implementation, you would use bcrypt or similar
    // For now, we'll compare the password directly (this is for demo purposes)
    const inputHash = createHash('sha256').update(input.password).digest('hex');
    
    // Check if password hash matches (assuming password_hash stores SHA256 hash)
    if (user.password_hash !== inputHash) {
      throw new Error('Invalid credentials');
    }

    // Generate simple token
    const token = generateToken(user.id, user.username, user.role);

    // Return user data (without password hash) and token
    return {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
        updated_at: user.updated_at
      },
      token
    };
  } catch (error) {
    console.error('Login failed:', error);
    throw error;
  }
};