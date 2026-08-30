import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private prisma: PrismaService,
    @Inject(JwtService) private jwt: JwtService,
    @Inject(JwtStrategy) private jwtStrategy: JwtStrategy,
  ) {}

  async register(dto: {
    email: string;
    password: string;
    full_name?: string;
    display_name?: string;
    phone_number?: string;
    employee_number?: string;
  }) {
    const email = dto.email?.trim().toLowerCase();
    if (!email || !dto.password) {
      throw new BadRequestException('email and password are required');
    }
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new BadRequestException('Email already registered');

    const count = await this.prisma.user.count();
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        full_name: dto.full_name || dto.display_name || email,
        display_name: dto.display_name || dto.full_name || email,
        phone_number: dto.phone_number || '',
        employee_number: dto.employee_number || `EMP-${Date.now()}`,
        role: count === 0 ? 'admin' : 'user',
        admin_approved: count === 0,
        is_active: true,
        company_ids: '[]',
        permission_group_ids: '[]',
      },
    });

    return this.issueTokens(user);
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email?.trim().toLowerCase() },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    if (!user.is_active) throw new ForbiddenException('Account is inactive');
    return this.issueTokens(user);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    return this.jwtStrategy.toPublicUser(user);
  }

  async updateMe(userId: string, data: Record<string, any>) {
    const allowed = [
      'full_name',
      'display_name',
      'phone_number',
      'sms_name',
      'employee_number',
      'profile_image',
      'department',
      'job_title',
      'work_periods',
      'tasks_card_settings',
      'tasks_inbox_card_settings',
      'tasks_default_view',
      'quick_time_defaults',
      'sidebar_favorites',
      'notes_sidebar_width',
    ];

    const update: Record<string, any> = {};
    for (const key of allowed) {
      if (data[key] === undefined) continue;
      if (
        [
          'work_periods',
          'tasks_card_settings',
          'tasks_inbox_card_settings',
          'quick_time_defaults',
          'sidebar_favorites',
        ].includes(key)
      ) {
        update[key] = JSON.stringify(data[key]);
      } else {
        update[key] = data[key];
      }
    }

    const user = await this.prisma.user.update({ where: { id: userId }, data: update });
    return this.jwtStrategy.toPublicUser(user);
  }

  private async issueTokens(user: any) {
    const payload = { sub: user.id, email: user.email };
    const accessToken = await this.jwt.signAsync(payload);
    return {
      accessToken,
      token: accessToken,
      user: this.jwtStrategy.toPublicUser(user),
    };
  }
}
