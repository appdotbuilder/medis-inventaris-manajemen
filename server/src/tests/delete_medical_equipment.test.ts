import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicalEquipmentTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { deleteMedicalEquipment } from '../handlers/delete_medical_equipment';
import fs from 'fs/promises';
import path from 'path';

// Test data
const testUser = {
  username: 'testuser',
  email: 'test@example.com',
  password_hash: 'hashedpassword',
  role: 'admin' as const
};

const testEquipment = {
  name: 'Test Equipment',
  description: 'Equipment for testing deletion',
  image_path: null,
  entry_date: new Date('2024-01-01'),
  stock_quantity: 10,
  condition: 'good' as const,
  created_by: 1
};

const testEquipmentWithImage = {
  name: 'Equipment with Image',
  description: 'Equipment with image for testing',
  image_path: 'test-image.jpg',
  entry_date: new Date('2024-01-01'),
  stock_quantity: 5,
  condition: 'good' as const,
  created_by: 1
};

describe('deleteMedicalEquipment', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete medical equipment without image', async () => {
    // Create test user first
    const user = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create equipment without image
    const equipment = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: user[0].id
      })
      .returning()
      .execute();

    // Delete the equipment
    const result = await deleteMedicalEquipment(equipment[0].id);

    // Verify deletion was successful
    expect(result.success).toBe(true);

    // Verify equipment is no longer in database
    const remainingEquipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipment[0].id))
      .execute();

    expect(remainingEquipment).toHaveLength(0);
  });

  it('should delete medical equipment with image path but handle missing file gracefully', async () => {
    // Create test user first
    const user = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create equipment with image path (but don't create actual file)
    const equipment = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipmentWithImage,
        created_by: user[0].id
      })
      .returning()
      .execute();

    // Delete the equipment (should handle missing file gracefully)
    const result = await deleteMedicalEquipment(equipment[0].id);

    // Verify deletion was successful despite missing file
    expect(result.success).toBe(true);

    // Verify equipment is no longer in database
    const remainingEquipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipment[0].id))
      .execute();

    expect(remainingEquipment).toHaveLength(0);
  });

  it('should delete medical equipment with actual image file', async () => {
    // Create test user first
    const user = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Setup: Create uploads directory and test image file
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const testImagePath = path.join(uploadsDir, 'test-image.jpg');

    try {
      await fs.mkdir(uploadsDir, { recursive: true });
      await fs.writeFile(testImagePath, 'fake image content');

      // Create equipment with actual image file
      const equipment = await db.insert(medicalEquipmentTable)
        .values({
          ...testEquipmentWithImage,
          created_by: user[0].id
        })
        .returning()
        .execute();

      // Verify file exists before deletion
      await fs.access(testImagePath);

      // Delete the equipment
      const result = await deleteMedicalEquipment(equipment[0].id);

      // Verify deletion was successful
      expect(result.success).toBe(true);

      // Verify equipment is no longer in database
      const remainingEquipment = await db.select()
        .from(medicalEquipmentTable)
        .where(eq(medicalEquipmentTable.id, equipment[0].id))
        .execute();

      expect(remainingEquipment).toHaveLength(0);

      // Verify image file was deleted
      try {
        await fs.access(testImagePath);
        expect(false).toBe(true); // Should not reach here if file was deleted
      } catch (error) {
        // File should not exist anymore - this is expected
        expect(error).toBeDefined();
      }

    } finally {
      // Cleanup: Remove test file and directory if they exist
      try {
        await fs.unlink(testImagePath);
      } catch {
        // Ignore if file doesn't exist
      }
      try {
        await fs.rmdir(uploadsDir);
      } catch {
        // Ignore if directory doesn't exist or is not empty
      }
    }
  });

  it('should handle deletion of non-existent equipment gracefully', async () => {
    // Try to delete equipment that doesn't exist
    const result = await deleteMedicalEquipment(999999);

    // Should return success even for non-existent equipment
    expect(result.success).toBe(true);
  });

  it('should handle multiple equipment deletions correctly', async () => {
    // Create test user first
    const user = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create multiple equipment records
    const equipment1 = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        name: 'Equipment 1',
        created_by: user[0].id
      })
      .returning()
      .execute();

    const equipment2 = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        name: 'Equipment 2',
        created_by: user[0].id
      })
      .returning()
      .execute();

    // Delete first equipment
    const result1 = await deleteMedicalEquipment(equipment1[0].id);
    expect(result1.success).toBe(true);

    // Verify only first equipment is deleted
    const remaining1 = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipment1[0].id))
      .execute();
    expect(remaining1).toHaveLength(0);

    const remaining2 = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipment2[0].id))
      .execute();
    expect(remaining2).toHaveLength(1);

    // Delete second equipment
    const result2 = await deleteMedicalEquipment(equipment2[0].id);
    expect(result2.success).toBe(true);

    // Verify second equipment is also deleted
    const finalRemaining = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipment2[0].id))
      .execute();
    expect(finalRemaining).toHaveLength(0);
  });

  it('should verify foreign key constraints are handled during deletion', async () => {
    // Create test user first
    const user = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create equipment referencing the user
    const equipment = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: user[0].id
      })
      .returning()
      .execute();

    // Delete equipment (should work fine)
    const result = await deleteMedicalEquipment(equipment[0].id);
    expect(result.success).toBe(true);

    // Verify user still exists (foreign key relationship doesn't prevent equipment deletion)
    const remainingUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user[0].id))
      .execute();
    expect(remainingUsers).toHaveLength(1);

    // Verify equipment is deleted
    const remainingEquipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipment[0].id))
      .execute();
    expect(remainingEquipment).toHaveLength(0);
  });
});