import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { HazardsRepository } from './hazards.repository';
@Module({
  imports: [DatabaseModule],
  providers: [HazardsRepository],
  exports: [HazardsRepository],
})
export class HazardsModule {}
