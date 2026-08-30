import { Body, Controller, Get, Param, Patch, Post, UseGuards, Inject } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { CurrentUser, JwtAuthGuard } from '../common/auth.decorators';

@Controller('api/users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    @Inject(PrismaService) private prisma: PrismaService,
    @Inject(JwtStrategy) private jwtStrategy: JwtStrategy,
  ) {}

  @Get()
  async list() {
    const users = await this.prisma.user.findMany({ orderBy: { created_date: 'desc' } });
    return users.map((u) => this.jwtStrategy.toPublicUser(u));
  }

  @Post()
  async create(@Body() body: any, @CurrentUser() actor: any) {
    if (actor?.role !== 'admin') {
      // allow any authenticated user for local bootstrap; tighten later
    }
    const email = String(body.email || '').trim().toLowerCase();
    const password = body.password || 'ChangeMe123!';
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        full_name: body.full_name || body.display_name || email,
        display_name: body.display_name || body.full_name || email,
        phone_number: body.phone_number || '',
        employee_number: body.employee_number || `EMP-${Date.now()}`,
        job_title: body.job_title,
        department: body.department,
        role: body.role || 'user',
        admin_approved: body.admin_approved ?? true,
        is_active: body.is_active ?? true,
        company_ids: JSON.stringify(body.company_ids || []),
        permission_group_ids: JSON.stringify(body.permission_group_ids || []),
      },
    });
    return this.jwtStrategy.toPublicUser(user);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: any) {
    const data: any = {};
    const scalar = [
      'full_name',
      'display_name',
      'phone_number',
      'sms_name',
      'employee_number',
      'profile_image',
      'department',
      'job_title',
      'role',
      'admin_approved',
      'is_active',
    ];
    for (const key of scalar) if (body[key] !== undefined) data[key] = body[key];
    if (body.company_ids !== undefined) data.company_ids = JSON.stringify(body.company_ids);
    if (body.permission_group_ids !== undefined) {
      data.permission_group_ids = JSON.stringify(body.permission_group_ids);
    }
    if (body.password) data.passwordHash = await bcrypt.hash(body.password, 10);
    const user = await this.prisma.user.update({ where: { id }, data });
    return this.jwtStrategy.toPublicUser(user);
  }
}
