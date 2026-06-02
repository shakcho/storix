import { Storage, Bucket } from '@google-cloud/storage';
import { logger } from '../../utils/logger';
import { StorageProvider, GcsStorageConfig } from './types';

/**
 * Google Cloud Storage provider (native SDK). Auth resolves from an explicit
 * service-account key file or Application Default Credentials.
 */
export class GcsStorageProvider implements StorageProvider {
  private bucket: Bucket;
  private bucketName: string;

  constructor(config: GcsStorageConfig) {
    this.bucketName = config.bucket;
    const storage = new Storage({
      projectId: config.projectId,
      keyFilename: config.keyFilename,
    });
    this.bucket = storage.bucket(config.bucket);
  }

  async init(): Promise<void> {
    // Unlike S3/RustFS we don't auto-create GCS buckets (needs project/billing).
    const [exists] = await this.bucket.exists();
    if (exists) {
      logger.info(`Storage: GCS bucket "${this.bucketName}" ready`);
    } else {
      logger.warn(
        `Storage: GCS bucket "${this.bucketName}" does not exist — create it in the GCP console`
      );
    }
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.bucket.file(key).save(body, { contentType, resumable: false });
  }

  async get(key: string): Promise<{ body: Buffer; contentType?: string }> {
    const file = this.bucket.file(key);
    const [body] = await file.download();
    const [metadata] = await file.getMetadata();
    return { body, contentType: metadata.contentType };
  }

  async delete(key: string): Promise<void> {
    await this.bucket.file(key).delete();
  }

  publicUrl(key: string): string {
    return `https://storage.googleapis.com/${this.bucketName}/${key}`;
  }

  async getSignedUrl(key: string, expiresIn: number): Promise<string> {
    const [url] = await this.bucket.file(key).getSignedUrl({
      version: 'v4',
      action: 'read',
      expires: Date.now() + expiresIn * 1000,
    });
    return url;
  }

  async stat(): Promise<{ totalFiles: number; totalSize: number }> {
    const [files] = await this.bucket.getFiles();
    let totalSize = 0;
    for (const file of files) {
      totalSize += Number(file.metadata.size ?? 0);
    }
    return { totalFiles: files.length, totalSize };
  }
}
