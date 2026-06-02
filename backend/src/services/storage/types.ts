/**
 * Storage provider abstraction.
 *
 * The rest of the app talks to a `StorageProvider` and never to a concrete
 * backend. Three backends are supported, selected by `FILE_STORAGE_TYPE`:
 *   - `rustfs` / `s3` -> S3-compatible (same API, differ only by endpoint)
 *   - `gcs`           -> Google Cloud Storage (native SDK)
 */

export type StorageType = 'rustfs' | 's3' | 'gcs';

export interface S3StorageConfig {
  /** Custom endpoint (e.g. http://localhost:9000 for RustFS). Omit for AWS S3. */
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Path-style addressing — required for RustFS/MinIO, false for AWS. */
  forcePathStyle: boolean;
  /** Optional public base URL used by `publicUrl()`. */
  publicUrl?: string;
}

export interface GcsStorageConfig {
  bucket: string;
  projectId?: string;
  /** Path to a service-account JSON key file. Falls back to ADC if omitted. */
  keyFilename?: string;
}

export type StorageConfig =
  | { type: 'rustfs' | 's3'; s3: S3StorageConfig }
  | { type: 'gcs'; gcs: GcsStorageConfig };

export interface StorageProvider {
  /** Ensure the backing bucket exists (auto-creates for RustFS/S3). */
  init(): Promise<void>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Buffer; contentType?: string }>;
  delete(key: string): Promise<void>;
  /** Direct (unsigned) URL to the object. */
  publicUrl(key: string): string;
  /** Time-limited signed download URL. `expiresIn` is in seconds. */
  getSignedUrl(key: string, expiresIn: number): Promise<string>;
  stat(): Promise<{ totalFiles: number; totalSize: number }>;
}
