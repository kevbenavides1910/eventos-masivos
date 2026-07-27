import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OfficersService } from './application/use-cases/officers.service';
import { OfficersController } from './presentation/officers.controller';

@Module({
  imports: [AuthModule],
  controllers: [OfficersController],
  providers: [OfficersService],
  exports: [OfficersService],
})
export class OfficersModule {}
