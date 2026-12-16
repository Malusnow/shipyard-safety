import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { PermitsDataModule } from '../permits/permits-data.module';
import { HazardsController } from './hazards.controller';
import { HazardsService } from './hazards.service';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HazardsRepository } from './hazards.repository';

@Module({
  imports: [DatabaseModule, AuthModule, UsersModule, PermitsDataModule],
  controllers: [HazardsController],
  providers: [HazardsRepository, HazardsService],
  exports: [HazardsRepository],
})
export class HazardsModule {}
