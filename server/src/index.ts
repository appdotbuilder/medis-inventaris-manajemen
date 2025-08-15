import { initTRPC, TRPCError } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  loginInputSchema,
  createUserInputSchema,
  updateUserInputSchema,
  createMedicalEquipmentInputSchema,
  updateMedicalEquipmentInputSchema,
  fileUploadInputSchema
} from './schema';

// Import handlers
import { loginUser } from './handlers/auth_login';
import { createUser } from './handlers/create_user';
import { getUsers } from './handlers/get_users';
import { updateUser } from './handlers/update_user';
import { deleteUser } from './handlers/delete_user';
import { createMedicalEquipment } from './handlers/create_medical_equipment';
import { getMedicalEquipment, getMedicalEquipmentById } from './handlers/get_medical_equipment';
import { updateMedicalEquipment } from './handlers/update_medical_equipment';
import { deleteMedicalEquipment } from './handlers/delete_medical_equipment';
import { getDashboardStats } from './handlers/get_dashboard_stats';
import { uploadImage, deleteImage } from './handlers/upload_image';
import { verifyToken, requireAuth, requireAdmin, type AuthContext } from './handlers/auth_middleware';

const t = initTRPC.context<AuthContext>().create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  requireAuth(ctx);
  return next({ ctx });
});
const adminProcedure = t.procedure.use(async ({ ctx, next }) => {
  requireAdmin(ctx);
  return next({ ctx });
});

const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  auth: router({
    login: publicProcedure
      .input(loginInputSchema)
      .mutation(({ input }) => loginUser(input)),
  }),

  // User management routes (Admin only)
  users: router({
    create: adminProcedure
      .input(createUserInputSchema)
      .mutation(({ input }) => createUser(input)),
    
    getAll: adminProcedure
      .query(() => getUsers()),
    
    update: adminProcedure
      .input(updateUserInputSchema)
      .mutation(({ input }) => updateUser(input)),
    
    delete: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => deleteUser(input.id)),
  }),

  // Medical equipment routes
  equipment: router({
    create: protectedProcedure
      .input(createMedicalEquipmentInputSchema)
      .mutation(({ input, ctx }) => createMedicalEquipment(input, ctx.user!.id)),
    
    getAll: protectedProcedure
      .query(() => getMedicalEquipment()),
    
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getMedicalEquipmentById(input.id)),
    
    update: protectedProcedure
      .input(updateMedicalEquipmentInputSchema)
      .mutation(({ input }) => updateMedicalEquipment(input)),
    
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => deleteMedicalEquipment(input.id)),
  }),

  // Dashboard routes
  dashboard: router({
    stats: protectedProcedure
      .query(() => getDashboardStats()),
  }),

  // File upload routes
  files: router({
    uploadImage: protectedProcedure
      .input(fileUploadInputSchema)
      .mutation(({ input }) => uploadImage(input)),
    
    deleteImage: protectedProcedure
      .input(z.object({ imagePath: z.string() }))
      .mutation(({ input }) => deleteImage(input.imagePath)),
  }),
});

export type AppRouter = typeof appRouter;

async function createContext({ req }: { req: any }): Promise<AuthContext> {
  // Extract token from Authorization header
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (!token) {
    return { user: null };
  }

  try {
    const user = await verifyToken(token);
    return { user };
  } catch (error) {
    return { user: null };
  }
}

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext,
  });
  
  server.listen(port);
  console.log(`Medical Inventory Management TRPC server listening at port: ${port}`);
}

start();