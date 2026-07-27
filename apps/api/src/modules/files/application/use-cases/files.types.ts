import { documentConfirmSchema, presignUploadSchema } from '@eventos-alfa/shared';
import type { z } from 'zod';

export { documentConfirmSchema, presignUploadSchema };
export type PresignUploadInput = z.infer<typeof presignUploadSchema>;
