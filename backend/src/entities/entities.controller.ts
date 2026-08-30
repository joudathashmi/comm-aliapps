import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards, Inject } from '@nestjs/common';
import { EntitiesService } from './entities.service';
import { CurrentUser, JwtAuthGuard } from '../common/auth.decorators';

@Controller('api/entities')
@UseGuards(JwtAuthGuard)
export class EntitiesController {
  constructor(@Inject(EntitiesService) private entities: EntitiesService) {}

  @Get(':entity')
  list(
    @Param('entity') entity: string,
    @Query('order') order?: string,
    @Query('limit') limit?: string,
  ) {
    return this.entities.list(entity, order, limit ? Number(limit) : undefined);
  }

  @Post(':entity/filter')
  filter(
    @Param('entity') entity: string,
    @Body() body: { filter?: Record<string, any>; order?: string; limit?: number },
  ) {
    return this.entities.filter(entity, body?.filter || {}, body?.order, body?.limit);
  }

  @Get(':entity/:id')
  get(@Param('entity') entity: string, @Param('id') id: string) {
    return this.entities.get(entity, id);
  }

  @Post(':entity')
  create(
    @Param('entity') entity: string,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    return this.entities.create(entity, body, user?.email || user?.id);
  }

  @Patch(':entity/:id')
  update(@Param('entity') entity: string, @Param('id') id: string, @Body() body: any) {
    return this.entities.update(entity, id, body);
  }

  @Delete(':entity/:id')
  remove(@Param('entity') entity: string, @Param('id') id: string) {
    return this.entities.delete(entity, id);
  }

  @Post(':entity/delete-many')
  deleteMany(@Param('entity') entity: string, @Body() body: { filter?: Record<string, any> }) {
    return this.entities.deleteMany(entity, body?.filter || {});
  }

  @Post(':entity/bulk-update')
  bulkUpdate(
    @Param('entity') entity: string,
    @Body() body: { updates?: Array<{ id: string; data: Record<string, any> }> },
  ) {
    return this.entities.bulkUpdate(entity, body?.updates || []);
  }
}
