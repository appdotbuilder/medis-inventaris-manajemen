import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { medicalEquipmentTable, usersTable } from '../db/schema';
import { type CreateMedicalEquipmentInput } from '../schema';
import { createMedicalEquipment } from '../handlers/create_medical_equipment';
import { eq, and, gte, lte, type SQL } from 'drizzle-orm';

// Create test user first (required for foreign key)
const createTestUser = async () => {
  const result = await db.insert(usersTable)
    .values({
      username: 'testuser',
      email: 'test@example.com',
      password_hash: 'hashedpassword',
      role: 'admin'
    })
    .returning()
    .execute();
  return result[0];
};

// Test input with all required fields
const testInput: CreateMedicalEquipmentInput = {
  name: 'Digital X-Ray Machine',
  description: 'High-resolution digital radiography system',
  image_path: '/uploads/xray-machine.jpg',
  entry_date: new Date('2024-01-15'),
  stock_quantity: 2,
  condition: 'good'
};

describe('createMedicalEquipment', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create medical equipment with valid input', async () => {
    // Create prerequisite user
    const user = await createTestUser();

    const result = await createMedicalEquipment(testInput, user.id);

    // Verify basic field mapping
    expect(result.name).toEqual('Digital X-Ray Machine');
    expect(result.description).toEqual(testInput.description);
    expect(result.image_path).toEqual('/uploads/xray-machine.jpg');
    expect(result.entry_date).toEqual(testInput.entry_date);
    expect(result.stock_quantity).toEqual(2);
    expect(result.condition).toEqual('good');
    expect(result.created_by).toEqual(user.id);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save medical equipment to database', async () => {
    const user = await createTestUser();
    const result = await createMedicalEquipment(testInput, user.id);

    // Query database to verify persistence
    const equipment = await db.select()
      .from(medicalEquipmentTable)
      .where(eq(medicalEquipmentTable.id, result.id))
      .execute();

    expect(equipment).toHaveLength(1);
    expect(equipment[0].name).toEqual('Digital X-Ray Machine');
    expect(equipment[0].description).toEqual(testInput.description);
    expect(equipment[0].image_path).toEqual('/uploads/xray-machine.jpg');
    expect(equipment[0].entry_date).toEqual(testInput.entry_date);
    expect(equipment[0].stock_quantity).toEqual(2);
    expect(equipment[0].condition).toEqual('good');
    expect(equipment[0].created_by).toEqual(user.id);
    expect(equipment[0].created_at).toBeInstanceOf(Date);
    expect(equipment[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle equipment with null image_path', async () => {
    const user = await createTestUser();
    const inputWithNullImage: CreateMedicalEquipmentInput = {
      ...testInput,
      image_path: null
    };

    const result = await createMedicalEquipment(inputWithNullImage, user.id);

    expect(result.image_path).toBeNull();
    expect(result.name).toEqual(testInput.name);
    expect(result.description).toEqual(testInput.description);
  });

  it('should handle different equipment conditions', async () => {
    const user = await createTestUser();

    // Test minor_damage condition
    const minorDamageInput: CreateMedicalEquipmentInput = {
      ...testInput,
      name: 'Ultrasound Machine',
      condition: 'minor_damage'
    };

    const minorResult = await createMedicalEquipment(minorDamageInput, user.id);
    expect(minorResult.condition).toEqual('minor_damage');

    // Test major_damage condition
    const majorDamageInput: CreateMedicalEquipmentInput = {
      ...testInput,
      name: 'CT Scanner',
      condition: 'major_damage'
    };

    const majorResult = await createMedicalEquipment(majorDamageInput, user.id);
    expect(majorResult.condition).toEqual('major_damage');
  });

  it('should create equipment with zero stock quantity', async () => {
    const user = await createTestUser();
    const zeroStockInput: CreateMedicalEquipmentInput = {
      ...testInput,
      name: 'Out of Stock Equipment',
      stock_quantity: 0
    };

    const result = await createMedicalEquipment(zeroStockInput, user.id);
    expect(result.stock_quantity).toEqual(0);
    expect(result.name).toEqual('Out of Stock Equipment');
  });

  it('should throw error when user does not exist', async () => {
    const nonExistentUserId = 99999;

    await expect(createMedicalEquipment(testInput, nonExistentUserId))
      .rejects.toThrow(/User not found/i);
  });

  it('should query equipment by date range correctly', async () => {
    const user = await createTestUser();
    
    // Create equipment with specific entry date
    await createMedicalEquipment(testInput, user.id);

    // Test date filtering
    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-12-31');

    // Build query step by step with proper conditions
    const conditions: SQL<unknown>[] = [
      gte(medicalEquipmentTable.entry_date, startDate),
      lte(medicalEquipmentTable.entry_date, endDate)
    ];

    const equipment = await db.select()
      .from(medicalEquipmentTable)
      .where(and(...conditions))
      .execute();

    expect(equipment.length).toBeGreaterThan(0);
    equipment.forEach(item => {
      expect(item.entry_date).toBeInstanceOf(Date);
      expect(item.entry_date >= startDate).toBe(true);
      expect(item.entry_date <= endDate).toBe(true);
    });
  });

  it('should handle equipment with large stock quantity', async () => {
    const user = await createTestUser();
    const largeStockInput: CreateMedicalEquipmentInput = {
      ...testInput,
      name: 'Disposable Supplies',
      stock_quantity: 10000
    };

    const result = await createMedicalEquipment(largeStockInput, user.id);
    expect(result.stock_quantity).toEqual(10000);
    expect(typeof result.stock_quantity).toBe('number');
  });
});