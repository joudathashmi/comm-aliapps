import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { EntitiesModule } from './entities/entities.module';
import { FunctionsModule } from './functions/functions.module';
import { UploadsModule } from './uploads/uploads.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    EntitiesModule,
    FunctionsModule,
    UploadsModule,
    IntegrationsModule,
  ],
})
export class AppModule {}
