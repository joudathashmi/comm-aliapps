import { Inject, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@Inject(PrismaService) private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'v16-local-dev-secret-change-me',
    });
  }

  async validate(payload: { sub: string; email: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.is_active) return null;
    return this.toPublicUser(user);
  }

  toPublicUser(user: any) {
    const parse = (v: any, fallback: any) => {
      if (v == null || v === '') return fallback;
      if (typeof v !== 'string') return v;
      try {
        return JSON.parse(v);
      } catch {
        return fallback;
      }
    };

    const { passwordHash, ...rest } = user;
    return {
      ...rest,
      company_ids: parse(user.company_ids, []),
      permission_group_ids: parse(user.permission_group_ids, []),
      work_periods: parse(user.work_periods, undefined),
      tasks_card_settings: parse(user.tasks_card_settings, undefined),
      tasks_inbox_card_settings: parse(user.tasks_inbox_card_settings, undefined),
      quick_time_defaults: parse(user.quick_time_defaults, undefined),
      sidebar_favorites: parse(user.sidebar_favorites, []),
      created_date: user.created_date?.toISOString?.() || user.created_date,
      updated_date: user.updated_date?.toISOString?.() || user.updated_date,
    };
  }
}
