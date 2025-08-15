import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicalEquipmentTable } from '../db/schema';
import { getDashboardStats } from '../handlers/get_dashboard_stats';

describe('getDashboardStats', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return zero stats when no equipment exists', async () => {
    const result = await getDashboardStats();

    expect(result.total_equipment).toEqual(0);
    expect(result.total_stock).toEqual(0);
    expect(result.condition_summary.good).toEqual(0);
    expect(result.condition_summary.minor_damage).toEqual(0);
    expect(result.condition_summary.major_damage).toEqual(0);
  });

  it('should calculate correct stats for single equipment item', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashed_password',
        role: 'user'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create a single equipment item
    await db.insert(medicalEquipmentTable)
      .values({
        name: 'Test Equipment',
        description: 'Test Description',
        image_path: null,
        entry_date: new Date(),
        stock_quantity: 25,
        condition: 'good',
        created_by: userId
      })
      .execute();

    const result = await getDashboardStats();

    expect(result.total_equipment).toEqual(1);
    expect(result.total_stock).toEqual(25);
    expect(result.condition_summary.good).toEqual(1);
    expect(result.condition_summary.minor_damage).toEqual(0);
    expect(result.condition_summary.major_damage).toEqual(0);
  });

  it('should calculate correct stats for multiple equipment items', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashed_password',
        role: 'admin'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create multiple equipment items with different conditions
    await db.insert(medicalEquipmentTable)
      .values([
        {
          name: 'Equipment 1',
          description: 'Good condition equipment',
          image_path: null,
          entry_date: new Date(),
          stock_quantity: 10,
          condition: 'good',
          created_by: userId
        },
        {
          name: 'Equipment 2',
          description: 'Minor damage equipment',
          image_path: '/images/equipment2.jpg',
          entry_date: new Date(),
          stock_quantity: 5,
          condition: 'minor_damage',
          created_by: userId
        },
        {
          name: 'Equipment 3',
          description: 'Major damage equipment',
          image_path: null,
          entry_date: new Date(),
          stock_quantity: 3,
          condition: 'major_damage',
          created_by: userId
        },
        {
          name: 'Equipment 4',
          description: 'Another good equipment',
          image_path: null,
          entry_date: new Date(),
          stock_quantity: 15,
          condition: 'good',
          created_by: userId
        }
      ])
      .execute();

    const result = await getDashboardStats();

    expect(result.total_equipment).toEqual(4);
    expect(result.total_stock).toEqual(33); // 10 + 5 + 3 + 15
    expect(result.condition_summary.good).toEqual(2);
    expect(result.condition_summary.minor_damage).toEqual(1);
    expect(result.condition_summary.major_damage).toEqual(1);
  });

  it('should handle equipment with zero stock correctly', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashed_password',
        role: 'user'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create equipment with zero stock
    await db.insert(medicalEquipmentTable)
      .values([
        {
          name: 'Out of Stock Equipment',
          description: 'No stock available',
          image_path: null,
          entry_date: new Date(),
          stock_quantity: 0,
          condition: 'good',
          created_by: userId
        },
        {
          name: 'In Stock Equipment',
          description: 'Has stock',
          image_path: null,
          entry_date: new Date(),
          stock_quantity: 20,
          condition: 'minor_damage',
          created_by: userId
        }
      ])
      .execute();

    const result = await getDashboardStats();

    expect(result.total_equipment).toEqual(2);
    expect(result.total_stock).toEqual(20); // 0 + 20
    expect(result.condition_summary.good).toEqual(1);
    expect(result.condition_summary.minor_damage).toEqual(1);
    expect(result.condition_summary.major_damage).toEqual(0);
  });

  it('should handle all conditions represented in data', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashed_password',
        role: 'admin'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create equipment representing all possible conditions
    await db.insert(medicalEquipmentTable)
      .values([
        {
          name: 'Good Equipment 1',
          description: 'Perfect condition',
          image_path: null,
          entry_date: new Date('2024-01-15'),
          stock_quantity: 8,
          condition: 'good',
          created_by: userId
        },
        {
          name: 'Good Equipment 2',
          description: 'Also good',
          image_path: null,
          entry_date: new Date('2024-01-20'),
          stock_quantity: 12,
          condition: 'good',
          created_by: userId
        },
        {
          name: 'Minor Damage Equipment',
          description: 'Needs minor repair',
          image_path: '/path/to/image.jpg',
          entry_date: new Date('2024-02-01'),
          stock_quantity: 6,
          condition: 'minor_damage',
          created_by: userId
        },
        {
          name: 'Major Damage Equipment 1',
          description: 'Severely damaged',
          image_path: null,
          entry_date: new Date('2024-02-10'),
          stock_quantity: 2,
          condition: 'major_damage',
          created_by: userId
        },
        {
          name: 'Major Damage Equipment 2',
          description: 'Also severely damaged',
          image_path: null,
          entry_date: new Date('2024-02-15'),
          stock_quantity: 1,
          condition: 'major_damage',
          created_by: userId
        }
      ])
      .execute();

    const result = await getDashboardStats();

    expect(result.total_equipment).toEqual(5);
    expect(result.total_stock).toEqual(29); // 8 + 12 + 6 + 2 + 1
    expect(result.condition_summary.good).toEqual(2);
    expect(result.condition_summary.minor_damage).toEqual(1);
    expect(result.condition_summary.major_damage).toEqual(2);
  });

  it('should handle large stock quantities correctly', async () => {
    // Create a test user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashed_password',
        role: 'admin'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create equipment with large stock quantities
    await db.insert(medicalEquipmentTable)
      .values({
        name: 'High Volume Equipment',
        description: 'Equipment with large stock',
        image_path: null,
        entry_date: new Date(),
        stock_quantity: 1000,
        condition: 'good',
        created_by: userId
      })
      .execute();

    const result = await getDashboardStats();

    expect(result.total_equipment).toEqual(1);
    expect(result.total_stock).toEqual(1000);
    expect(result.condition_summary.good).toEqual(1);
    expect(result.condition_summary.minor_damage).toEqual(0);
    expect(result.condition_summary.major_damage).toEqual(0);
  });
});