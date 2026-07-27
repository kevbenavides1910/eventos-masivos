import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { IStorageAdapter, PresignResult } from '../application/ports/storage.port';

@Injectable()
export class R2StorageAdapter implements IStorageAdapter {
  private readonly logger = new Logger(R2StorageAdapter.name);
  private readonly client: S3Client | null;
  private readonly bucket: string;
  private readonly publicBase: string;

  constructor(private readonly config: ConfigService) {
    const accountId = config.get<string>('R2_ACCOUNT_ID') || '';
    const endpoint =
      config.get<string>('R2_ENDPOINT') ||
      (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
    const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID') || '';
    const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY') || '';
    this.bucket = config.get<string>('R2_BUCKET') || 'eventos-alfa';
    this.publicBase = config.get<string>('R2_PUBLIC_BASE_URL') || '';

    if (endpoint && accessKeyId && secretAccessKey) {
      this.client = new S3Client({
        region: 'auto',
        endpoint,
        credentials: { accessKeyId, secretAccessKey },
        forcePathStyle: true,
      });
      this.logger.log(`R2 listo · bucket=${this.bucket}`);
    } else {
      this.client = null;
      const missing = [
        !endpoint && 'R2_ENDPOINT|R2_ACCOUNT_ID',
        !accessKeyId && 'R2_ACCESS_KEY_ID',
        !secretAccessKey && 'R2_SECRET_ACCESS_KEY',
      ]
        .filter(Boolean)
        .join(', ');
      this.logger.warn(
        `R2 incompleto (${missing || 'credenciales'}) — usando URLs mock locales`,
      );
    }
  }

  async createPresignedUpload(input: {
    key: string;
    mimeType: string;
    sizeBytes: number;
  }): Promise<PresignResult> {
    if (!this.client) {
      const base = this.config.get<string>('API_ORIGIN', 'http://localhost:4000');
      return {
        uploadUrl: `${base}/mock-upload/${encodeURIComponent(input.key)}`,
        key: input.key,
        publicUrl: `${base}/mock-files/${encodeURIComponent(input.key)}`,
        headers: { 'Content-Type': input.mimeType },
      };
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: input.key,
      ContentType: input.mimeType,
      ContentLength: input.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: 900 });
    return {
      uploadUrl,
      key: input.key,
      publicUrl: this.publicBase ? `${this.publicBase}/${input.key}` : undefined,
      headers: { 'Content-Type': input.mimeType },
    };
  }

  async createPresignedDownload(input: { key: string; expiresIn?: number }) {
    if (!this.client) {
      const base = this.config.get<string>('API_ORIGIN', 'http://localhost:4000');
      return {
        downloadUrl: `${base}/mock-files/${encodeURIComponent(input.key)}`,
        key: input.key,
      };
    }
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: input.key,
    });
    const downloadUrl = await getSignedUrl(this.client, command, {
      expiresIn: input.expiresIn ?? 900,
    });
    return { downloadUrl, key: input.key };
  }
}
