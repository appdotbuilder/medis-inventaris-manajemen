import { type User } from '../schema';

export async function getUsers(): Promise<Omit<User, 'password_hash'>[]> {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is fetching all users from the database (Admin only).
    // Should exclude password_hash from returned data for security.
    return Promise.resolve([]);
}