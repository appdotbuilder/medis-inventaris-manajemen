import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { medicalEquipmentTable, usersTable } from '../db/schema';
import { type UpdateMedicalEquipmentInput, type CreateUserInput } from '../schema';
import { updateMedicalEquipment } from '../handlers/update_medical_equipment';
import { eq } from 'drizzle-orm';

// Test user for foreign key relationships
const testUser: CreateUserInput = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'password123',
  role: 'admin'
};

// Test equipment data
const testEquipment = {
  name: 'MRI Scanner',
  description: 'High-resolution MRI scanner',
  image_path: '/images/mri.jpg',
  entry_date: new Date('2023-01-01'),
  stock_quantity: 2,
  condition: 'good' as const,
  created_by: 1
};

describe('updateMedicalEquipment', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update equipment with all fields', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: 'hashed_password',
        role: testUser.role
      })
      .returning()
      .execute();

    // Create initial equipment
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: userResult[0].id
      })
      .returning()
      .execute();

    const equipmentId = equipmentResult[0].id;

    // Update input with all fields
    const updateInput: UpdateMedicalEquipmentInput = {
      id: equipmentId,
      name: 'Updated MRI Scanner',
      description: 'Updated high-resolution MRI scanner',
      image_path: '/images/new-mri.jpg',
      entry_date: new Date('2023-06-01'),
      stock_quantity: 3,
      condition: 'minor_damage'
    };

    const result = await updateMedicalEquipment(updateInput);

    // Verify all fields were updated
    expect(result.id).toEqual(equipmentId);
    expect(result.name).toEqual('Updated MRI Scanner');
    expect(result.description).toEqual('Updated high-resolution MRI scanner');
    expect(result.image_path).toEqual('/images/new-mri.jpg');
    expect(result.entry_date).toEqual(new Date('2023-06-01'));
    expect(result.stock_quantity).toEqual(3);
    expect(result.condition).toEqual('minor_damage');
    expect(result.created_by).toEqual(userResult[0].id);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should update equipment with partial fields', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: 'hashed_password',
        role: testUser.role
      })
      .returning()
      .execute();

    // Create initial equipment
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: userResult[0].id
      })
      .returning()
      .execute();

    const equipmentId = equipmentResult[0].id;
    const originalCreatedAt = equipmentResult[0].created_at;

    // Update input with only some fields
    const updateInput: UpdateMedicalEquipmentInput = {
      id: equipmentId,
      name: 'Partially Updated MRI',
      stock_quantity: 5
    };

    const result = await updateMedicalEquipment(updateInput);

    // Verify only specified fields were updated
    expect(result.id).toEqual(equipmentId);
    expect(result.name).toEqual('Partially Updated MRI'); // Updated
    expect(result.stock_quantity).toEqual(5); // Updated
    expect(result.description).toEqual(testEquipment.description); // Unchanged
    expect(result.image_path).toEqual(testEquipment.image_path); // Unchanged
    expect(result.condition).toEqual(testEquipment.condition); // Unchanged
    expect(result.created_at).toEqual(originalCreatedAt); // Unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save updated equipment to database', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: 'hashed_password',
        role: testUser.role
      })
      .returning()
      .execute();

    // Create initial equipment
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: userResult[0].id
      })
      .returning()
      .execute();

    const equipmentId = equipmentResult[0].id;

    const updateInput: UpdateMedicalEquipmentInput = {
      id: equipmentId,
      name: 'Database Test Equipment',
      condition: 'major_damage'
    };

    await updateMedicalEquipment(updateInput);

    // Verify changes were persisted to database
    const updatedEquipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipmentId))
      .execute();

    expect(updatedEquipment).toHaveLength(1);
    expect(updatedEquipment[0].name).toEqual('Database Test Equipment');
    expect(updatedEquipment[0].condition).toEqual('major_damage');
    expect(updatedEquipment[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle null image_path update', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: 'hashed_password',
        role: testUser.role
      })
      .returning()
      .execute();

    // Create initial equipment with image
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: userResult[0].id
      })
      .returning()
      .execute();

    const equipmentId = equipmentResult[0].id;

    // Update to remove image (set to null)
    const updateInput: UpdateMedicalEquipmentInput = {
      id: equipmentId,
      image_path: null
    };

    const result = await updateMedicalEquipment(updateInput);

    expect(result.image_path).toBeNull();
    
    // Verify in database
    const updatedEquipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, equipmentId))
      .execute();

    expect(updatedEquipment[0].image_path).toBeNull();
  });

  it('should throw error for non-existent equipment', async () => {
    const updateInput: UpdateMedicalEquipmentInput = {
      id: 99999, // Non-existent ID
      name: 'This should fail'
    };

    await expect(updateMedicalEquipment(updateInput)).rejects.toThrow(/not found/i);
  });

  it('should update updated_at timestamp automatically', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: 'hashed_password',
        role: testUser.role
      })
      .returning()
      .execute();

    // Create initial equipment
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: userResult[0].id
      })
      .returning()
      .execute();

    const equipmentId = equipmentResult[0].id;
    const originalUpdatedAt = equipmentResult[0].updated_at;

    // Wait a bit to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const updateInput: UpdateMedicalEquipmentInput = {
      id: equipmentId,
      name: 'Timestamp Test'
    };

    const result = await updateMedicalEquipment(updateInput);

    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > originalUpdatedAt).toBe(true);
  });

  it('should preserve foreign key relationship', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: 'hashed_password',
        role: testUser.role
      })
      .returning()
      .execute();

    // Create initial equipment
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({
        ...testEquipment,
        created_by: userResult[0].id
      })
      .returning()
      .execute();

    const equipmentId = equipmentResult[0].id;

    const updateInput: UpdateMedicalEquipmentInput = {
      id: equipmentId,
      description: 'Updated description'
    };

    const result = await updateMedicalEquipment(updateInput);

    // Verify foreign key relationship is preserved
    expect(result.created_by).toEqual(userResult[0].id);
    
    // Verify the relationship exists in database
    const equipmentWithUser = await db.select()
      .from(medicalEquipmentTable)
      .innerJoin(usersTable, eq(medicalEquipmentTable.created_by, usersTable.id))
      .where(eq(medicalEquipmentTable.id, equipmentId))
      .execute();

    expect(equipmentWithUser).toHaveLength(1);
    expect(equipmentWithUser[0].users.id).toEqual(userResult[0].id);
  });
});