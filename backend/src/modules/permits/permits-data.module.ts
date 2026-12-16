import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { PermitsRepository } from './permits.repository';

@Module({
  imports: [DatabaseModule],
  providers: [PermitsRepository],
  exports: [PermitsRepository],
})
export class PermitsDataModule {}
