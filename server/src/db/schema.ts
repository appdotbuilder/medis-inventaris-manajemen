import { serial, text, pgTable, timestamp, integer, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Define PostgreSQL enums
export const userRoleEnum = pgEnum('user_role', ['admin', 'user']);
export const equipmentConditionEnum = pgEnum('equipment_condition', ['good', 'minor_damage', 'major_damage']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Medical equipment table
export const medicalEquipmentTable = pgTable('medical_equipment', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  image_path: text('image_path'), // Nullable for optional images
  entry_date: timestamp('entry_date').notNull(),
  stock_quantity: integer('stock_quantity').notNull(),
  condition: equipmentConditionEnum('condition').notNull(),
  created_by: integer('created_by').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Define relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  equipment: many(medicalEquipmentTable)
}));

export const medicalEquipmentRelations = relations(medicalEquipmentTable, ({ one }) => ({
  creator: one(usersTable, {
    fields: [medicalEquipmentTable.created_by],
    references: [usersTable.id]
  })
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;
export type MedicalEquipment = typeof medicalEquipmentTable.$inferSelect;
export type NewMedicalEquipment = typeof medicalEquipmentTable.$inferInsert;

// Export all tables and relations for proper query building
export const tables = {
  users: usersTable,
  medicalEquipment: medicalEquipmentTable
};

export const tableRelations = {
  usersRelations,
  medicalEquipmentRelations
};