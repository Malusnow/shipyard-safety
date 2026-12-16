import { StatisticsModule } from './modules/statistics/statistics.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PermitsModule } from './modules/permits/permits.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { BasicDataModule } from './modules/basic-data/basic-data.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule,
    HealthModule,
    DashboardModule,
    StatisticsModule,
    AuthModule,
    UsersModule,
    BasicDataModule,
    PermitsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
