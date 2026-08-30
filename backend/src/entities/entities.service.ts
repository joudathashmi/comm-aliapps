import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtStrategy } from '../auth/jwt.strategy';

const USER_ENTITY = 'User';

@Injectable()
export class EntitiesService {
  constructor(
    @Inject(PrismaService) private prisma: PrismaService,
    @Inject(JwtStrategy) private jwtStrategy: JwtStrategy,
  ) {}

  private parse(data: string) {
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }

  private serialize(obj: any) {
    return JSON.stringify(obj ?? {});
  }

  private toRecord(row: any) {
    const data = this.parse(row.data);
    return {
      id: row.id,
      ...data,
      created_by: row.created_by ?? data.created_by,
      created_date: row.created_date?.toISOString?.() || row.created_date,
      updated_date: row.updated_date?.toISOString?.() || row.updated_date,
    };
  }

  private sortRecords(records: any[], orderBy?: string) {
    if (!orderBy) return records;
    const desc = orderBy.startsWith('-');
    const field = desc ? orderBy.slice(1) : orderBy;
    return [...records].sort((a, b) => {
      const av = a?.[field];
      const bv = b?.[field];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av < bv) return desc ? 1 : -1;
      if (av > bv) return desc ? -1 : 1;
      return 0;
    });
  }

  private matchFilter(record: any, filter: Record<string, any> = {}) {
    return Object.entries(filter).every(([key, value]) => {
      if (value === undefined) return true;
      const actual = record[key];
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        if ('$in' in value) return (value.$in || []).includes(actual);
        if ('$ne' in value) return actual !== value.$ne;
        if ('$contains' in value) {
          if (Array.isArray(actual)) return actual.includes(value.$contains);
          return String(actual || '').includes(String(value.$contains));
        }
      }
      if (Array.isArray(actual) && !Array.isArray(value)) {
        return actual.includes(value);
      }
      return actual === value;
    });
  }

  async list(entity: string, orderBy?: string, limit?: number) {
    if (entity === USER_ENTITY) {
      const users = await this.prisma.user.findMany({ orderBy: { created_date: 'desc' } });
      let records = users.map((u) => this.jwtStrategy.toPublicUser(u));
      records = this.sortRecords(records, orderBy);
      if (limit) records = records.slice(0, limit);
      return records;
    }

    const rows = await this.prisma.entityRecord.findMany({
      where: { entity },
      orderBy: { created_date: 'desc' },
      take: limit || undefined,
    });
    let records = rows.map((r) => this.toRecord(r));
    records = this.sortRecords(records, orderBy);
    if (limit) records = records.slice(0, limit);
    return records;
  }

  async filter(entity: string, filter: Record<string, any> = {}, orderBy?: string, limit?: number) {
    const all = await this.list(entity, orderBy);
    let records = all.filter((r) => this.matchFilter(r, filter));
    if (limit) records = records.slice(0, limit);
    return records;
  }

  async get(entity: string, id: string) {
    if (entity === USER_ENTITY) {
      const user = await this.prisma.user.findUnique({ where: { id } });
      if (!user) throw new NotFoundException(`${entity} not found`);
      return this.jwtStrategy.toPublicUser(user);
    }
    const row = await this.prisma.entityRecord.findFirst({ where: { id, entity } });
    if (!row) throw new NotFoundException(`${entity} not found`);
    return this.toRecord(row);
  }

  async create(entity: string, data: Record<string, any>, createdBy?: string) {
    if (entity === USER_ENTITY) {
      throw new BadRequestException('Use auth/register or users admin endpoints to create users');
    }
    const { id: _ignore, created_date: _c, updated_date: _u, ...rest } = data || {};
    const row = await this.prisma.entityRecord.create({
      data: {
        entity,
        data: this.serialize(rest),
        created_by: createdBy || rest.created_by || null,
      },
    });
    return this.toRecord(row);
  }

  async update(entity: string, id: string, data: Record<string, any>) {
    if (entity === USER_ENTITY) {
      const allowed = [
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
        'company_ids',
        'permission_group_ids',
        'work_periods',
        'tasks_card_settings',
        'tasks_inbox_card_settings',
        'tasks_default_view',
        'quick_time_defaults',
        'sidebar_favorites',
      ];
      const update: Record<string, any> = {};
      for (const key of allowed) {
        if (data[key] === undefined) continue;
        if (
          [
            'company_ids',
            'permission_group_ids',
            'work_periods',
            'tasks_card_settings',
            'tasks_inbox_card_settings',
            'quick_time_defaults',
            'sidebar_favorites',
          ].includes(key)
        ) {
          update[key] = typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]);
        } else {
          update[key] = data[key];
        }
      }
      const user = await this.prisma.user.update({ where: { id }, data: update });
      return this.jwtStrategy.toPublicUser(user);
    }

    const row = await this.prisma.entityRecord.findFirst({ where: { id, entity } });
    if (!row) throw new NotFoundException(`${entity} not found`);
    const current = this.parse(row.data);
    const { id: _i, created_date: _c, updated_date: _u, created_by: _cb, ...patch } = data || {};
    const merged = { ...current, ...patch };
    const updated = await this.prisma.entityRecord.update({
      where: { id },
      data: { data: this.serialize(merged) },
    });
    return this.toRecord(updated);
  }

  async delete(entity: string, id: string) {
    if (entity === USER_ENTITY) {
      await this.prisma.user.delete({ where: { id } });
      return { id };
    }
    const row = await this.prisma.entityRecord.findFirst({ where: { id, entity } });
    if (!row) throw new NotFoundException(`${entity} not found`);
    await this.prisma.entityRecord.delete({ where: { id } });
    return { id };
  }

  async deleteMany(entity: string, filter: Record<string, any>) {
    const matches = await this.filter(entity, filter);
    for (const item of matches) {
      await this.delete(entity, item.id);
    }
    return { deleted: matches.length };
  }

  async bulkUpdate(entity: string, updates: Array<{ id: string; data: Record<string, any> }>) {
    const results = [];
    for (const item of updates || []) {
      results.push(await this.update(entity, item.id, item.data || {}));
    }
    return results;
  }
}
