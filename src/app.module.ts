import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { join } from 'path';
import { AdminModule } from './admin/admin.module';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { CmsModule } from './cms/cms.module';
import { CommerceModule } from './commerce/commerce.module';
import { HealthModule } from './health/health.module';
import { MailModule } from './mail/mail.module';
import { MatchEventsModule } from './match-events/match-events.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
      {
        name: 'auth',
        ttl: 60_000,
        limit: 20,
      },
    ]),
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [join(__dirname, '..', '.env'), '.env'],
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => {
        const uri =
          config.get<string>('MONGODB_URI') ??
          'mongodb://127.0.0.1:27017/taraji-store';
        return {
          uri,
          serverSelectionTimeoutMS: 10_000,
          retryWrites: true,
          bufferCommands: true,
        };
      },
      inject: [ConfigService],
    }),
    HealthModule,
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'assets'),
      serveRoot: '/assets/',
      serveStaticOptions: {
        index: false,
        fallthrough: true,
      },
    }),
    UsersModule,
    MailModule,
    AuthModule,
    ProductsModule,
    CommerceModule,
    CmsModule,
    MatchEventsModule,
    AdminModule,
    AiModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
