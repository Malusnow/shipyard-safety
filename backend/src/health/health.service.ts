import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly databaseService: DatabaseService,
  ) {}

  async check() {
    try {
      await this.databaseService.ping();

      return {
        status: 'ok',
        database: 'connected',
      };
    } catch {
      throw new ServiceUnavailableException('Database connection failed');
    }
  }
}
