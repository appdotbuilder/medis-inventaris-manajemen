import { db } from '../db';
import { medicalEquipmentTable, usersTable } from '../db/schema';
import { type CreateMedicalEquipmentInput, type MedicalEquipment } from '../schema';
import { eq } from 'drizzle-orm';

export async function createMedicalEquipment(input: CreateMedicalEquipmentInput, userId: number): Promise<MedicalEquipment> {
  try {
    // Verify that the user exists (foreign key validation)
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (user.length === 0) {
      throw new Error('User not found');
    }

    // Insert medical equipment record
    const result = await db.insert(medicalEquipmentTable)
      .values({
        name: input.name,
        description: input.description,
        image_path: input.image_path,
        entry_date: input.entry_date,
        stock_quantity: input.stock_quantity,
        condition: input.condition,
        created_by: userId
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Medical equipment creation failed:', error);
    throw error;
  }
}