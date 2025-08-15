import { db } from '../db';
import { medicalEquipmentTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import fs from 'fs/promises';
import path from 'path';

export async function deleteMedicalEquipment(id: number): Promise<{ success: boolean }> {
  try {
    // First, fetch the equipment record to get image_path
    const equipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, id))
      .execute();

    if (equipment.length === 0) {
      // Equipment not found - consider this a successful deletion
      return { success: true };
    }

    const equipmentRecord = equipment[0];

    // Delete associated image file if it exists
    if (equipmentRecord.image_path) {
      try {
        // Construct full file path (assuming uploads are stored in server/uploads)
        const uploadsDir = path.join(process.cwd(), 'uploads');
        const fullImagePath = path.join(uploadsDir, equipmentRecord.image_path);
        
        // Check if file exists before attempting deletion
        await fs.access(fullImagePath);
        await fs.unlink(fullImagePath);
      } catch (fileError) {
        // Log but don't fail if image file couldn't be deleted
        console.warn('Failed to delete image file:', equipmentRecord.image_path, fileError);
      }
    }

    // Delete the equipment record from database
    await db.delete(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, id))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Medical equipment deletion failed:', error);
    throw error;
  }
}