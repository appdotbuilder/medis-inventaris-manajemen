import { z } from 'zod';

// Enums for validation
export const userRoleEnum = z.enum(['admin', 'user']);
export const equipmentConditionEnum = z.enum(['good', 'minor_damage', 'major_damage']);

// User schemas
export const userSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string(),
  password_hash: z.string(),
  role: userRoleEnum,
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// User authentication schemas
export const loginInputSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required')
});

export type LoginInput = z.infer<typeof loginInputSchema>;

export const createUserInputSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email format'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: userRoleEnum
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const updateUserInputSchema = z.object({
  id: z.number(),
  username: z.string().min(3).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  role: userRoleEnum.optional()
});

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

// Medical equipment schemas
export const medicalEquipmentSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  image_path: z.string().nullable(),
  entry_date: z.coerce.date(),
  stock_quantity: z.number().int(),
  condition: equipmentConditionEnum,
  created_by: z.number(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type MedicalEquipment = z.infer<typeof medicalEquipmentSchema>;

export const createMedicalEquipmentInputSchema = z.object({
  name: z.string().min(1, 'Equipment name is required'),
  description: z.string().min(1, 'Description is required'),
  image_path: z.string().nullable(),
  entry_date: z.coerce.date(),
  stock_quantity: z.number().int().nonnegative('Stock quantity must be >= 0'),
  condition: equipmentConditionEnum
});

export type CreateMedicalEquipmentInput = z.infer<typeof createMedicalEquipmentInputSchema>;

export const updateMedicalEquipmentInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  image_path: z.string().nullable().optional(),
  entry_date: z.coerce.date().optional(),
  stock_quantity: z.number().int().nonnegative().optional(),
  condition: equipmentConditionEnum.optional()
});

export type UpdateMedicalEquipmentInput = z.infer<typeof updateMedicalEquipmentInputSchema>;

// Dashboard stats schema
export const dashboardStatsSchema = z.object({
  total_equipment: z.number(),
  total_stock: z.number(),
  condition_summary: z.object({
    good: z.number(),
    minor_damage: z.number(),
    major_damage: z.number()
  })
});

export type DashboardStats = z.infer<typeof dashboardStatsSchema>;

// Authentication response schema
export const authResponseSchema = z.object({
  user: userSchema.omit({ password_hash: true }),
  token: z.string()
});

export type AuthResponse = z.infer<typeof authResponseSchema>;

// File upload schema
export const fileUploadInputSchema = z.object({
  file: z.any(), // Will be handled by multer middleware
  maxSize: z.number().default(2 * 1024 * 1024), // 2MB default
  allowedTypes: z.array(z.string()).default(['image/jpeg', 'image/png'])
});

export type FileUploadInput = z.infer<typeof fileUploadInputSchema>;