import { type FileUploadInput } from '../schema';
import { promises as fs } from 'fs';
import { join } from 'path';
import { randomBytes } from 'crypto';

// Create uploads directory path
const UPLOADS_DIR = join(process.cwd(), 'uploads', 'medical-equipment');

// Ensure uploads directory exists
async function ensureUploadsDirectory(): Promise<void> {
  try {
    await fs.access(UPLOADS_DIR);
  } catch {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
  }
}

// Generate unique filename to prevent conflicts
function generateFileName(originalName: string): string {
  const timestamp = Date.now();
  const random = randomBytes(8).toString('hex');
  const extension = originalName.split('.').pop() || '';
  return `${timestamp}-${random}.${extension}`;
}

// Validate file type and size
function validateFile(file: any, maxSize: number, allowedTypes: string[]): void {
  if (!file) {
    throw new Error('No file provided');
  }

  if (!file.mimetype) {
    throw new Error('Invalid file: missing mimetype');
  }

  if (!allowedTypes.includes(file.mimetype)) {
    throw new Error(`Invalid file type. Allowed types: ${allowedTypes.join(', ')}`);
  }

  if (!file.size || file.size > maxSize) {
    throw new Error(`File too large. Maximum size: ${Math.round(maxSize / (1024 * 1024))}MB`);
  }
}

export async function uploadImage(input: FileUploadInput): Promise<{ imagePath: string }> {
  try {
    // Validate file against input constraints
    validateFile(input.file, input.maxSize, input.allowedTypes);

    // Ensure upload directory exists
    await ensureUploadsDirectory();

    // Generate unique filename
    const fileName = generateFileName(input.file.originalname || 'upload.jpg');
    const filePath = join(UPLOADS_DIR, fileName);

    // Save file to disk
    if (input.file.buffer) {
      // File uploaded as buffer (multer memory storage)
      await fs.writeFile(filePath, input.file.buffer);
    } else if (input.file.path) {
      // File uploaded as temp file (multer disk storage)
      await fs.copyFile(input.file.path, filePath);
      // Clean up temp file
      await fs.unlink(input.file.path).catch(() => {}); // Ignore cleanup errors
    } else {
      throw new Error('Invalid file object: no buffer or path found');
    }

    // Return relative path for storage in database
    const relativePath = `/uploads/medical-equipment/${fileName}`;
    
    return { imagePath: relativePath };

  } catch (error) {
    console.error('Image upload failed:', error);
    throw error;
  }
}

export async function deleteImage(imagePath: string): Promise<{ success: boolean }> {
  try {
    if (!imagePath) {
      throw new Error('No image path provided');
    }

    // Convert relative path to absolute path
    // Remove leading slash and convert to filesystem path
    const cleanPath = imagePath.replace(/^\/+/, '');
    const fullPath = join(process.cwd(), cleanPath);

    // Validate that we're only deleting files in our uploads directory
    if (!fullPath.startsWith(UPLOADS_DIR)) {
      throw new Error('Invalid image path: outside uploads directory');
    }

    // Check if file exists before attempting deletion
    try {
      await fs.access(fullPath);
    } catch {
      // File doesn't exist - consider it successfully "deleted"
      return { success: true };
    }

    // Delete the file
    await fs.unlink(fullPath);
    
    return { success: true };

  } catch (error) {
    console.error('Image deletion failed:', error);
    throw error;
  }
}

// Helper function to clean up multiple images (for batch operations)
export async function deleteImages(imagePaths: string[]): Promise<{ success: boolean; errors: string[] }> {
  const errors: string[] = [];

  for (const imagePath of imagePaths) {
    try {
      await deleteImage(imagePath);
    } catch (error) {
      errors.push(`Failed to delete ${imagePath}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  return {
    success: errors.length === 0,
    errors
  };
}