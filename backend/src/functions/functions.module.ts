import { Module } from '@nestjs/common';
import { FunctionsService } from './functions.service';
import { FunctionsController } from './functions.controller';
import { EntitiesModule } from '../entities/entities.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [EntitiesModule, AuthModule],
  controllers: [FunctionsController],
  providers: [FunctionsService],
  exports: [FunctionsService],
})
export class FunctionsModule {}
