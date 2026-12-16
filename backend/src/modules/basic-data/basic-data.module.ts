import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { WorkTypesController } from './work-types.controller';
import { WorkTypesService } from './work-types.service';
import { WorkTypesRepository } from './work-types.repository';
import { WorkLocationsController } from './work-locations.controller';
import { WorkLocationsService } from './work-locations.service';
import { WorkLocationsRepository } from './work-locations.repository';

@Module({
  imports: [DatabaseModule, AuthModule],
  exports: [WorkTypesRepository, WorkLocationsRepository],
  controllers: [WorkTypesController, WorkLocationsController],
  providers: [
    WorkTypesService,
    WorkTypesRepository,
    WorkLocationsService,
    WorkLocationsRepository,
  ],
})
export class BasicDataModule {}
