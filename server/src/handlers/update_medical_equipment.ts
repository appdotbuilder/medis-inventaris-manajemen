import { db } from '../db';
import { medicalEquipmentTable } from '../db/schema';
import { type UpdateMedicalEquipmentInput, type MedicalEquipment } from '../schema';
import { eq } from 'drizzle-orm';

export const updateMedicalEquipment = async (input: UpdateMedicalEquipmentInput): Promise<MedicalEquipment> => {
  try {
    // First, check if the equipment exists
    const existingEquipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, input.id))
      .execute();

    if (existingEquipment.length === 0) {
      throw new Error(`Medical equipment with id ${input.id} not found`);
    }

    // Build update object with only provided fields
    const updateData: Partial<typeof medicalEquipmentTable.$inferInsert> = {
      updated_at: new Date()
    };

    if (input.name !== undefined) {
      updateData.name = input.name;
    }

    if (input.description !== undefined) {
      updateData.description = input.description;
    }

    if (input.image_path !== undefined) {
      updateData.image_path = input.image_path;
    }

    if (input.entry_date !== undefined) {
      updateData.entry_date = input.entry_date;
    }

    if (input.stock_quantity !== undefined) {
      updateData.stock_quantity = input.stock_quantity;
    }

    if (input.condition !== undefined) {
      updateData.condition = input.condition;
    }

    // Update the equipment record
    const result = await db.update(medicalEquipmentTable)
      .set(updateData)
      .where(eq(medicalEquipmentTable.id, input.id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Medical equipment update failed:', error);
    throw error;
  }
};