import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';

@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  ok() {
    return { status: 'ok', ts: new Date().toISOString() };
  }

  @Get('db')
  async db() {
    const stateMap: Record<number, string> = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    const stateCode = this.connection.readyState;
    const state = stateMap[stateCode] ?? 'unknown';
    const db = this.connection.db;

    if (!db) {
      return {
        status: 'error',
        mongodb: {
          state,
          stateCode,
          ping: 'failed',
          database: this.connection.name,
          error: 'MongoDB driver not initialized yet',
        },
      };
    }

    try {
      await db.admin().ping();
      return {
        status: 'ok',
        mongodb: {
          state,
          stateCode,
          ping: 'ok',
          database: this.connection.name,
        },
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'MongoDB ping failed';
      return {
        status: 'error',
        mongodb: {
          state,
          stateCode,
          ping: 'failed',
          database: this.connection.name,
          error: message,
        },
      };
    }
  }
}
