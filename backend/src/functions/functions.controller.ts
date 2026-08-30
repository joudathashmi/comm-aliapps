import { Body, Controller, Param, Post, UseGuards, Inject } from '@nestjs/common';
import { FunctionsService } from './functions.service';
import { CurrentUser, JwtAuthGuard } from '../common/auth.decorators';

@Controller('api/functions')
@UseGuards(JwtAuthGuard)
export class FunctionsController {
  constructor(@Inject(FunctionsService) private functions: FunctionsService) {}

  @Post(':name')
  invoke(@Param('name') name: string, @Body() body: any, @CurrentUser() user: any) {
    return this.functions.invoke(name, body || {}, user);
  }
}
