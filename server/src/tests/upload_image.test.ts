import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { promises as fs } from 'fs';
import { join } from 'path';
import { type FileUploadInput } from '../schema';
import { uploadImage, deleteImage, deleteImages } from '../handlers/upload_image';

const UPLOADS_DIR = join(process.cwd(), 'uploads', 'medical-equipment');

// Create mock file objects for testing
const createMockFile = (overrides: any = {}) => ({
  originalname: 'test-image.jpg',
  mimetype: 'image/jpeg',
  size: 1024 * 500, // 500KB
  buffer: Buffer.from('fake image data'),
  ...overrides
});

const createMockFileWithPath = (tempPath: string, overrides: any = {}) => ({
  originalname: 'test-image.jpg',
  mimetype: 'image/jpeg',
  size: 1024 * 500,
  path: tempPath,
  ...overrides
});

describe('uploadImage', () => {
  beforeEach(async () => {
    // Ensure uploads directory exists for testing
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
  });

  afterEach(async () => {
    // Clean up uploads directory after each test
    try {
      const files = await fs.readdir(UPLOADS_DIR);
      await Promise.all(
        files.map(file => fs.unlink(join(UPLOADS_DIR, file)).catch(() => {}))
      );
    } catch {
      // Directory might not exist, ignore error
    }
  });

  it('should upload valid image file with buffer', async () => {
    const mockFile = createMockFile();
    const input: FileUploadInput = {
      file: mockFile,
      maxSize: 2 * 1024 * 1024, // 2MB
      allowedTypes: ['image/jpeg', 'image/png']
    };

    const result = await uploadImage(input);

    expect(result.imagePath).toMatch(/^\/uploads\/medical-equipment\/\d+-[a-f0-9]+\.jpg$/);

    // Verify file was actually saved
    const fileName = result.imagePath.split('/').pop()!;
    const savedFile = await fs.readFile(join(UPLOADS_DIR, fileName));
    expect(savedFile.toString()).toEqual('fake image data');
  });

  it('should upload valid image file with temp path', async () => {
    // Create a temporary file
    const tempPath = join(process.cwd(), 'temp-test-file.jpg');
    await fs.writeFile(tempPath, 'temporary file data');

    try {
      const mockFile = createMockFileWithPath(tempPath);
      const input: FileUploadInput = {
        file: mockFile,
        maxSize: 2 * 1024 * 1024,
        allowedTypes: ['image/jpeg', 'image/png']
      };

      const result = await uploadImage(input);

      expect(result.imagePath).toMatch(/^\/uploads\/medical-equipment\/\d+-[a-f0-9]+\.jpg$/);

      // Verify file was copied to uploads directory
      const fileName = result.imagePath.split('/').pop()!;
      const savedFile = await fs.readFile(join(UPLOADS_DIR, fileName));
      expect(savedFile.toString()).toEqual('temporary file data');

      // Verify temp file was cleaned up
      await expect(fs.access(tempPath)).rejects.toThrow();
    } finally {
      // Clean up temp file if it still exists
      await fs.unlink(tempPath).catch(() => {});
    }
  });

  it('should handle PNG files correctly', async () => {
    const mockFile = createMockFile({
      originalname: 'test-image.png',
      mimetype: 'image/png'
    });
    
    const input: FileUploadInput = {
      file: mockFile,
      maxSize: 2 * 1024 * 1024,
      allowedTypes: ['image/jpeg', 'image/png']
    };

    const result = await uploadImage(input);
    
    expect(result.imagePath).toMatch(/^\/uploads\/medical-equipment\/\d+-[a-f0-9]+\.png$/);
  });

  it('should throw error for missing file', async () => {
    const input: FileUploadInput = {
      file: null,
      maxSize: 2 * 1024 * 1024,
      allowedTypes: ['image/jpeg', 'image/png']
    };

    await expect(uploadImage(input)).rejects.toThrow(/No file provided/i);
  });

  it('should throw error for invalid file type', async () => {
    const mockFile = createMockFile({
      mimetype: 'text/plain',
      originalname: 'document.txt'
    });
    
    const input: FileUploadInput = {
      file: mockFile,
      maxSize: 2 * 1024 * 1024,
      allowedTypes: ['image/jpeg', 'image/png']
    };

    await expect(uploadImage(input)).rejects.toThrow(/Invalid file type/i);
  });

  it('should throw error for oversized file', async () => {
    const mockFile = createMockFile({
      size: 3 * 1024 * 1024 // 3MB
    });
    
    const input: FileUploadInput = {
      file: mockFile,
      maxSize: 2 * 1024 * 1024, // 2MB limit
      allowedTypes: ['image/jpeg', 'image/png']
    };

    await expect(uploadImage(input)).rejects.toThrow(/File too large/i);
  });

  it('should throw error for file without mimetype', async () => {
    const mockFile = createMockFile({
      mimetype: undefined
    });
    
    const input: FileUploadInput = {
      file: mockFile,
      maxSize: 2 * 1024 * 1024,
      allowedTypes: ['image/jpeg', 'image/png']
    };

    await expect(uploadImage(input)).rejects.toThrow(/missing mimetype/i);
  });

  it('should throw error for invalid file object', async () => {
    const mockFile = {
      originalname: 'test.jpg',
      mimetype: 'image/jpeg',
      size: 1024
      // Missing both buffer and path
    };
    
    const input: FileUploadInput = {
      file: mockFile,
      maxSize: 2 * 1024 * 1024,
      allowedTypes: ['image/jpeg', 'image/png']
    };

    await expect(uploadImage(input)).rejects.toThrow(/no buffer or path found/i);
  });
});

describe('deleteImage', () => {
  beforeEach(async () => {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
  });

  afterEach(async () => {
    // Clean up uploads directory
    try {
      const files = await fs.readdir(UPLOADS_DIR);
      await Promise.all(
        files.map(file => fs.unlink(join(UPLOADS_DIR, file)).catch(() => {}))
      );
    } catch {
      // Directory might not exist, ignore error
    }
  });

  it('should delete existing image file', async () => {
    // Create a test file
    const fileName = 'test-image.jpg';
    const filePath = join(UPLOADS_DIR, fileName);
    await fs.writeFile(filePath, 'test content');

    // Delete the file
    const imagePath = `/uploads/medical-equipment/${fileName}`;
    const result = await deleteImage(imagePath);

    expect(result.success).toBe(true);

    // Verify file was deleted
    await expect(fs.access(filePath)).rejects.toThrow();
  });

  it('should handle deletion of non-existent file gracefully', async () => {
    const imagePath = '/uploads/medical-equipment/non-existent.jpg';
    const result = await deleteImage(imagePath);

    expect(result.success).toBe(true);
  });

  it('should throw error for empty path', async () => {
    await expect(deleteImage('')).rejects.toThrow(/No image path provided/i);
  });

  it('should throw error for path outside uploads directory', async () => {
    const maliciousPath = '/etc/passwd';
    
    await expect(deleteImage(maliciousPath)).rejects.toThrow(/outside uploads directory/i);
  });

  it('should handle paths with multiple leading slashes', async () => {
    // Create a test file
    const fileName = 'test-image.jpg';
    const filePath = join(UPLOADS_DIR, fileName);
    await fs.writeFile(filePath, 'test content');

    // Delete with multiple leading slashes
    const imagePath = `///uploads/medical-equipment/${fileName}`;
    const result = await deleteImage(imagePath);

    expect(result.success).toBe(true);
    await expect(fs.access(filePath)).rejects.toThrow();
  });
});

describe('deleteImages', () => {
  beforeEach(async () => {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
  });

  afterEach(async () => {
    // Clean up uploads directory
    try {
      const files = await fs.readdir(UPLOADS_DIR);
      await Promise.all(
        files.map(file => fs.unlink(join(UPLOADS_DIR, file)).catch(() => {}))
      );
    } catch {
      // Directory might not exist, ignore error
    }
  });

  it('should delete multiple images successfully', async () => {
    // Create test files
    const files = ['image1.jpg', 'image2.png', 'image3.jpg'];
    const imagePaths: string[] = [];

    for (const fileName of files) {
      const filePath = join(UPLOADS_DIR, fileName);
      await fs.writeFile(filePath, `content of ${fileName}`);
      imagePaths.push(`/uploads/medical-equipment/${fileName}`);
    }

    const result = await deleteImages(imagePaths);

    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);

    // Verify all files were deleted
    for (const fileName of files) {
      const filePath = join(UPLOADS_DIR, fileName);
      await expect(fs.access(filePath)).rejects.toThrow();
    }
  });

  it('should handle mix of existing and non-existing files', async () => {
    // Create one test file
    const existingFile = 'existing.jpg';
    const existingPath = join(UPLOADS_DIR, existingFile);
    await fs.writeFile(existingPath, 'existing content');

    const imagePaths = [
      `/uploads/medical-equipment/${existingFile}`,
      '/uploads/medical-equipment/non-existent.jpg'
    ];

    const result = await deleteImages(imagePaths);

    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);

    // Verify existing file was deleted
    await expect(fs.access(existingPath)).rejects.toThrow();
  });

  it('should collect errors for invalid paths', async () => {
    const imagePaths = [
      '/etc/passwd', // Invalid path
      '', // Empty path
      '/uploads/medical-equipment/valid.jpg' // Valid path (non-existent file)
    ];

    const result = await deleteImages(imagePaths);

    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(2); // Two invalid paths
    expect(result.errors[0]).toMatch(/outside uploads directory/i);
    expect(result.errors[1]).toMatch(/No image path provided/i);
  });

  it('should handle empty array', async () => {
    const result = await deleteImages([]);

    expect(result.success).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});