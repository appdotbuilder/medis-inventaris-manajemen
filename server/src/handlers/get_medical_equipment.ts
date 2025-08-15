import { db } from '../db';
import { medicalEquipmentTable } from '../db/schema';
import { type MedicalEquipment } from '../schema';
import { eq } from 'drizzle-orm';

export async function getMedicalEquipment(): Promise<MedicalEquipment[]> {
  try {
    const results = await db.select()
      .from(medicalEquipmentTable)
      .execute();

    // Convert timestamps and return the medical equipment data
    return results.map(equipment => ({
      ...equipment,
      entry_date: equipment.entry_date,
      created_at: equipment.created_at,
      updated_at: equipment.updated_at
    }));
  } catch (error) {
    console.error('Failed to fetch medical equipment:', error);
    throw error;
  }
}

export async function getMedicalEquipmentById(id: number): Promise<MedicalEquipment | null> {
  try {
    const results = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const equipment = results[0];
    return {
      ...equipment,
      entry_date: equipment.entry_date,
      created_at: equipment.created_at,
      updated_at: equipment.updated_at
    };
  } catch (error) {
    console.error('Failed to fetch medical equipment by ID:', error);
    throw error;
  }
}