import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';
import { storageProvider } from './storage';

export interface StoredFile {
  id: string;
  /** Object key in the storage backend (also used for delete/download). */
  key: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  url?: string;
  createdAt: Date;
}

class FileStorageService {
  // Multer configuration for file uploads. Files are kept in memory so we can
  // upload the buffer straight to the object store (RustFS / S3 / GCS).
  getMulterConfig() {
    const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
      // Define allowed file types
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'text/plain',
        'text/markdown',
        'application/pdf',
        'audio/mpeg',
        'audio/wav',
        'audio/mp3',
        'video/mp4',
        'video/webm',
      ];

      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('File type not allowed'));
      }
    };

    return multer({
      storage: multer.memoryStorage(),
      fileFilter,
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit
      },
    });
  }

  async storeFile(
    file: Express.Multer.File,
    userId: string,
    storyId?: string
  ): Promise<StoredFile> {
    try {
      const fileId = uuidv4();
      const fileExtension = path.extname(file.originalname);
      const filename = `${fileId}${fileExtension}`;
      const key = `uploads/${userId}/${storyId ?? 'misc'}/${filename}`;

      await storageProvider.put(key, file.buffer, file.mimetype);
      const url = storageProvider.publicUrl(key);

      const storedFile: StoredFile = {
        id: fileId,
        key,
        filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        path: key,
        url,
        createdAt: new Date(),
      };

      logger.info(`File stored: ${storedFile.originalName} (${storedFile.size} bytes) -> ${key}`);
      return storedFile;
    } catch (error) {
      logger.error('File storage error:', error);
      throw new Error('Failed to store file');
    }
  }

  async deleteFile(key: string): Promise<boolean> {
    try {
      // NOTE: file metadata persistence is still a TODO — callers pass the
      // object key directly. Once files are tracked in the DB, resolve the key
      // from the record and enforce ownership before deleting.
      await storageProvider.delete(key);
      logger.info(`File deleted: ${key}`);
      return true;
    } catch (error) {
      logger.error('File deletion error:', error);
      return false;
    }
  }

  async getFileUrl(key: string): Promise<string | null> {
    try {
      return await storageProvider.getSignedUrl(key, 3600);
    } catch (error) {
      logger.error('File URL retrieval error:', error);
      return null;
    }
  }

  // Generate a time-limited signed URL for an object.
  async generatePresignedUrl(key: string, expiresIn: number = 3600): Promise<string | null> {
    try {
      return await storageProvider.getSignedUrl(key, expiresIn);
    } catch (error) {
      logger.error('Presigned URL generation error:', error);
      return null;
    }
  }

  // Aggregate storage statistics from the backing bucket.
  async getStorageStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    availableSpace: number;
  }> {
    try {
      const { totalFiles, totalSize } = await storageProvider.stat();
      return {
        totalFiles,
        totalSize,
        availableSpace: 0, // object storage is effectively unbounded
      };
    } catch (error) {
      logger.error('Storage stats error:', error);
      return { totalFiles: 0, totalSize: 0, availableSpace: 0 };
    }
  }
}

export const fileStorageService = new FileStorageService();
