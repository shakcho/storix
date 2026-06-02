import { getFileStorageConfig } from '../../config/env';
import { StorageProvider, StorageConfig } from './types';
import { S3StorageProvider } from './s3Provider';
import { GcsStorageProvider } from './gcsProvider';

export * from './types';

export function createStorageProvider(config: StorageConfig): StorageProvider {
  switch (config.type) {
    case 'rustfs':
    case 's3':
      return new S3StorageProvider(config.s3);
    case 'gcs':
      return new GcsStorageProvider(config.gcs);
    default: {
      // Exhaustiveness guard — surfaces a compile error if a type is added.
      const _exhaustive: never = config;
      throw new Error(`Unsupported storage type: ${JSON.stringify(_exhaustive)}`);
    }
  }
}

/** Singleton provider built from the validated environment configuration. */
export const storageProvider: StorageProvider = createStorageProvider(
  getFileStorageConfig()
);
