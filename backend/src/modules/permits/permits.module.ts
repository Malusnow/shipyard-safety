import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { BasicDataModule } from '../basic-data/basic-data.module';
import { HazardsModule } from '../hazards/hazards.module';
import { PermitsController } from './permits.controller';
import { ApprovalsController } from './approvals.controller';
import { PermitsService } from './permits.service';
import { PermitsRepository } from './permits.repository';
@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    UsersModule,
    BasicDataModule,
    HazardsModule,
  ],
  controllers: [PermitsController, ApprovalsController],
  providers: [PermitsService, PermitsRepository],
})
export class PermitsModule {}
