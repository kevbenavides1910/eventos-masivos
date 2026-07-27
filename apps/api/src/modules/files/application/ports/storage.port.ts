export type PresignResult = {
  uploadUrl: string;
  key: string;
  publicUrl?: string;
  headers?: Record<string, string>;
};

export interface IStorageAdapter {
  createPresignedUpload(input: {
    key: string;
    mimeType: string;
    sizeBytes: number;
  }): Promise<PresignResult>;

  createPresignedDownload(input: { key: string; expiresIn?: number }): Promise<{
    downloadUrl: string;
    key: string;
  }>;
}

export const STORAGE_ADAPTER = Symbol('STORAGE_ADAPTER');
