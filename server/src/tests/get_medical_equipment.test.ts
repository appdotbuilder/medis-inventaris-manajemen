import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { medicalEquipmentTable, usersTable } from '../db/schema';
import { getMedicalEquipment, getMedicalEquipmentById } from '../handlers/get_medical_equipment';

// Test data
const testUser = {
  username: 'testuser',
  email: 'test@example.com',
  password_hash: 'hashedpassword',
  role: 'admin' as const
};

const testEquipment1 = {
  name: 'MRI Scanner',
  description: 'High-resolution MRI scanner for detailed imaging',
  image_path: '/images/mri-scanner.jpg',
  entry_date: new Date('2024-01-15'),
  stock_quantity: 2,
  condition: 'good' as const
};

const testEquipment2 = {
  name: 'X-Ray Machine',
  description: 'Digital X-ray machine with advanced imaging capabilities',
  image_path: null,
  entry_date: new Date('2024-02-20'),
  stock_quantity: 1,
  condition: 'minor_damage' as const
};

describe('getMedicalEquipment', () => {
  let testUserId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create a test user first (needed for foreign key constraint)
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    testUserId = userResult[0].id;
  });

  afterEach(resetDB);

  it('should return empty array when no equipment exists', async () => {
    const result = await getMedicalEquipment();
    expect(result).toEqual([]);
  });

  it('should return all medical equipment', async () => {
    // Insert test equipment
    await db.insert(medicalEquipmentTable)
      .values([
        { ...testEquipment1, created_by: testUserId },
        { ...testEquipment2, created_by: testUserId }
      ])
      .execute();

    const result = await getMedicalEquipment();

    expect(result).toHaveLength(2);
    
    // Check first equipment
    const mriScanner = result.find(eq => eq.name === 'MRI Scanner');
    expect(mriScanner).toBeDefined();
    expect(mriScanner!.name).toEqual('MRI Scanner');
    expect(mriScanner!.description).toEqual('High-resolution MRI scanner for detailed imaging');
    expect(mriScanner!.image_path).toEqual('/images/mri-scanner.jpg');
    expect(mriScanner!.stock_quantity).toEqual(2);
    expect(mriScanner!.condition).toEqual('good');
    expect(mriScanner!.created_by).toEqual(testUserId);
    expect(mriScanner!.id).toBeDefined();
    expect(mriScanner!.entry_date).toBeInstanceOf(Date);
    expect(mriScanner!.created_at).toBeInstanceOf(Date);
    expect(mriScanner!.updated_at).toBeInstanceOf(Date);

    // Check second equipment
    const xrayMachine = result.find(eq => eq.name === 'X-Ray Machine');
    expect(xrayMachine).toBeDefined();
    expect(xrayMachine!.name).toEqual('X-Ray Machine');
    expect(xrayMachine!.description).toEqual('Digital X-ray machine with advanced imaging capabilities');
    expect(xrayMachine!.image_path).toBeNull();
    expect(xrayMachine!.stock_quantity).toEqual(1);
    expect(xrayMachine!.condition).toEqual('minor_damage');
    expect(xrayMachine!.created_by).toEqual(testUserId);
  });

  it('should handle different equipment conditions', async () => {
    // Insert equipment with different conditions
    await db.insert(medicalEquipmentTable)
      .values([
        { ...testEquipment1, condition: 'good', created_by: testUserId },
        { ...testEquipment2, condition: 'minor_damage', created_by: testUserId },
        { 
          name: 'Ultrasound Machine', 
          description: 'Portable ultrasound device',
          image_path: null,
          entry_date: new Date('2024-03-01'),
          stock_quantity: 0,
          condition: 'major_damage' as const,
          created_by: testUserId 
        }
      ])
      .execute();

    const result = await getMedicalEquipment();

    expect(result).toHaveLength(3);
    
    const conditions = result.map(eq => eq.condition).sort();
    expect(conditions).toEqual(['good', 'major_damage', 'minor_damage']);
  });
});

describe('getMedicalEquipmentById', () => {
  let testUserId: number;
  let equipmentId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test equipment
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({ ...testEquipment1, created_by: testUserId })
      .returning()
      .execute();
    equipmentId = equipmentResult[0].id;
  });

  afterEach(resetDB);

  it('should return null when equipment does not exist', async () => {
    const result = await getMedicalEquipmentById(99999);
    expect(result).toBeNull();
  });

  it('should return medical equipment by ID', async () => {
    const result = await getMedicalEquipmentById(equipmentId);

    expect(result).toBeDefined();
    expect(result!.id).toEqual(equipmentId);
    expect(result!.name).toEqual('MRI Scanner');
    expect(result!.description).toEqual('High-resolution MRI scanner for detailed imaging');
    expect(result!.image_path).toEqual('/images/mri-scanner.jpg');
    expect(result!.stock_quantity).toEqual(2);
    expect(result!.condition).toEqual('good');
    expect(result!.created_by).toEqual(testUserId);
    expect(result!.entry_date).toBeInstanceOf(Date);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return equipment with null image_path', async () => {
    // Create equipment with null image_path
    const equipmentResult = await db.insert(medicalEquipmentTable)
      .values({ ...testEquipment2, created_by: testUserId })
      .returning()
      .execute();
    
    const result = await getMedicalEquipmentById(equipmentResult[0].id);

    expect(result).toBeDefined();
    expect(result!.name).toEqual('X-Ray Machine');
    expect(result!.image_path).toBeNull();
    expect(result!.condition).toEqual('minor_damage');
  });

  it('should handle equipment with different stock quantities', async () => {
    // Create equipment with zero stock
    const zeroStockEquipment = await db.insert(medicalEquipmentTable)
      .values({
        name: 'Out of Stock Equipment',
        description: 'Equipment currently out of stock',
        image_path: null,
        entry_date: new Date('2024-04-01'),
        stock_quantity: 0,
        condition: 'good' as const,
        created_by: testUserId
      })
      .returning()
      .execute();

    const result = await getMedicalEquipmentById(zeroStockEquipment[0].id);

    expect(result).toBeDefined();
    expect(result!.stock_quantity).toEqual(0);
    expect(result!.name).toEqual('Out of Stock Equipment');
  });
});