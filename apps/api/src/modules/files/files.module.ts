import { Module } from '@nestjs/common';
import { STORAGE_ADAPTER } from './application/ports/storage.port';
import { FilesService } from './application/use-cases/files.service';
import { R2StorageAdapter } from './infrastructure/r2-storage.adapter';
import { FilesController } from './presentation/files.controller';

@Module({
  controllers: [FilesController],
  providers: [
    FilesService,
    R2StorageAdapter,
    { provide: STORAGE_ADAPTER, useExisting: R2StorageAdapter },
  ],
  exports: [FilesService],
})
export class FilesModule {}
