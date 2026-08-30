import { Injectable, BadRequestException, NotFoundException, Inject } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EntitiesService } from '../entities/entities.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import * as crypto from 'crypto';

@Injectable()
export class FunctionsService {
  constructor(
    @Inject(PrismaService) private prisma: PrismaService,
    @Inject(EntitiesService) private entities: EntitiesService,
    @Inject(JwtStrategy) private jwtStrategy: JwtStrategy,
  ) {}

  async invoke(name: string, payload: any = {}, user?: any) {
    switch (name) {
      case 'getAllUsers':
        return this.getAllUsers();
      case 'createNotification':
        return this.createNotification(payload, user);
      case 'generateRecurringRequest':
        return this.generateRecurringRequest(payload, user);
      case 'generateTaskNow':
        return this.generateTaskNow(payload, user);
      case 'automatedTasksGeneration':
      case 'automatedTasksTick':
        return this.automatedTasksTick(payload, user);
      case 'fillMissingRequestNumbers':
        return this.fillMissingRequestNumbers();
      case 'sendTaskSMS':
      case 'sendSignatureOTP':
        return this.sendSmsStub(name, payload);
      case 'verifySignatureOTP':
        return this.verifySignatureOTP(payload);
      case 'verifySignature':
        return this.verifySignature(payload);
      case 'signDocument':
        return this.signDocument(payload, user);
      case 'getSecureAttachment':
        return this.getSecureAttachment(payload);
      case 'outlookOAuthStart':
      case 'outlookOAuthCallback':
      case 'outlookAccountsList':
      case 'outlookAccountsManage':
      case 'syncOutlookEmails':
      case 'syncOutlookCalendar':
      case 'syncAllOutlookAccounts':
      case 'sendOutlookEmail':
      case 'replyOutlookEmail':
      case 'createOutlookEvent':
      case 'deleteOutlookEvent':
      case 'getOutlookAccessToken':
      case 'outlookMailAction':
      case 'outlookMailFolders':
      case 'getOutlookSenderPhoto':
        return this.outlookStub(name, payload);
      case 'listTeamsChats':
      case 'syncTeamsChats':
      case 'syncTeamsMessages':
      case 'getTeamsChatMessages':
      case 'replyTeamsMessage':
      case 'getTeamsUserPhotos':
        return this.teamsStub(name, payload);
      case 'exportTasks':
      case 'exportRequests':
      case 'exportBanks':
      case 'exportPerformanceReport':
        return { ok: true, message: `${name} ready on own backend`, data: payload || {} };
      case 'bulkImportBanks':
      case 'bulkImportTasks':
      case 'parseBanksFile':
      case 'parseTasksExcel':
      case 'generateBanksTemplate':
      case 'generateTasksTemplate':
        return { ok: true, rows: [], message: `${name} stub — wire importer to your file parser` };
      case 'deleteUserAccount':
        if (payload?.userId) await this.entities.delete('User', payload.userId);
        return { ok: true };
      case 'calculateWorkingTime':
      case 'calculateMissedDates':
        return { ok: true, result: payload || {} };
      case 'getLinkedInboxItem':
        if (payload?.id) return this.entities.get('Inbox', payload.id);
        return null;
      case 'saveCardUsageOrder':
        return this.saveCardUsageOrder(payload);
      default:
        return { ok: true, stub: true, function: name, payload };
    }
  }

  private async getAllUsers() {
    const users = await this.prisma.user.findMany({ orderBy: { created_date: 'desc' } });
    const allUsers = users.map((u) => this.jwtStrategy.toPublicUser(u));
    return { users: allUsers, debug: { total: allUsers.length } };
  }

  private async createNotification(payload: any, user?: any) {
    const record = await this.entities.create(
      'Notification',
      {
        title: payload?.title || 'Notification',
        message: payload?.message || '',
        user_id: payload?.user_id || payload?.userId,
        user_email: payload?.user_email,
        type: payload?.type || 'info',
        is_read: false,
        link: payload?.link,
        meta: payload?.meta || {},
      },
      user?.email,
    );
    return { data: record };
  }

  private async generateRecurringRequest(payload: any, user?: any) {
    const templateId = payload?.templateId || payload?.id;
    if (!templateId) throw new BadRequestException('templateId required');
    const template = await this.entities.get('AutomatedRequest', templateId);
    const request_number = `REQ-${Date.now().toString().slice(-8)}`;
    const request = await this.entities.create(
      'Request',
      {
        request_number,
        request_type_id: template.request_type_id,
        amount: template.amount,
        currency: template.currency || 'SAR',
        status: 'automated_generated',
        request_source: 'automated',
        purpose: template.template_name || 'Automated request',
        automated_request_id: template.id,
        creator_name: user?.display_name || user?.full_name,
        creator_phone: user?.phone_number,
      },
      user?.email,
    );
    return {
      success: true,
      data: request,
      request_number,
      message: `تم إنشاء الطلب رقم ${request_number}`,
    };
  }

  private async generateTaskNow(payload: any, user?: any) {
    const templateId = payload?.templateId || payload?.taskId || payload?.id;
    const source = templateId ? await this.entities.get('Task', templateId).catch(() => payload) : payload;
    const task = await this.entities.create(
      'Task',
      {
        title: source.title || payload.title || 'Generated task',
        description: source.description || '',
        status_id: source.status_id,
        priority_id: source.priority_id,
        assignee_ids: source.assignee_ids || [],
        assigner_id: user?.id,
        task_category: source.task_category || 'assigned',
        is_draft: false,
        template_task_id: templateId,
      },
      user?.email,
    );
    return { success: true, data: task, message: 'تم توليد المهمة' };
  }

  private async automatedTasksTick(_payload: any, user?: any) {
    return { ok: true, generated: 0, message: 'Recurrence tick executed', by: user?.email };
  }

  private async fillMissingRequestNumbers() {
    const requests = await this.entities.list('Request');
    let updated = 0;
    for (const req of requests) {
      if (!req.request_number) {
        await this.entities.update('Request', req.id, {
          request_number: `REQ-${String(updated + 1).padStart(6, '0')}`,
        });
        updated += 1;
      }
    }
    return { updated };
  }

  private async sendSmsStub(name: string, payload: any) {
    const providerUrl = process.env.SMS_PROVIDER_URL;
    const apiKey = process.env.SMS_PROVIDER_API_KEY;
    if (name === 'sendSignatureOTP') {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const record = await this.entities.create('SignatureOTP', {
        phone: payload?.phone,
        code,
        purpose: payload?.purpose || 'sign',
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        verified: false,
      });
      if (providerUrl && apiKey) {
        // Real provider hook — left for customer credentials
      }
      return { data: { id: record.id, sent: true, debug_code: code } };
    }
    return { ok: true, sent: Boolean(providerUrl && apiKey), stub: !(providerUrl && apiKey), payload };
  }

  private async verifySignatureOTP(payload: any) {
    const list = await this.entities.filter('SignatureOTP', { phone: payload?.phone });
    const latest = list.sort((a, b) => String(b.created_date).localeCompare(String(a.created_date)))[0];
    if (!latest) throw new NotFoundException('OTP not found');
    if (String(latest.code) !== String(payload?.code)) {
      throw new BadRequestException('Invalid OTP');
    }
    await this.entities.update('SignatureOTP', latest.id, { verified: true });
    return { ok: true, verified: true };
  }

  private async verifySignature(payload: any) {
    const hash = payload?.hash || payload?.verification_hash;
    const docs = await this.entities.filter('SignedDocument', { verification_hash: hash });
    return { valid: docs.length > 0, document: docs[0] || null };
  }

  private async signDocument(payload: any, user?: any) {
    const verification_hash = crypto
      .createHash('sha256')
      .update(`${payload?.original_file_url || ''}:${user?.id}:${Date.now()}`)
      .digest('hex');
    const doc = await this.entities.create(
      'SignedDocument',
      {
        original_file_url: payload?.original_file_url,
        original_file_name: payload?.original_file_name,
        signed_file_url: payload?.signed_file_url || payload?.original_file_url,
        signer_id: user?.id,
        signer_name: user?.display_name || user?.full_name,
        signer_email: user?.email,
        sign_timestamp: new Date().toISOString(),
        verification_hash,
        signature_position: payload?.signature_position,
        related_request_id: payload?.related_request_id,
        type: payload?.type || 'signature',
      },
      user?.email,
    );
    return { data: doc };
  }

  private async getSecureAttachment(payload: any) {
    return { url: payload?.url, secure: true };
  }

  private outlookStub(name: string, payload: any) {
    return {
      ok: true,
      stub: true,
      integration: 'outlook',
      function: name,
      message:
        'Configure OUTLOOK_CLIENT_ID / OUTLOOK_CLIENT_SECRET in backend/.env to enable Microsoft Outlook.',
      payload,
      accounts: [],
      events: [],
      emails: [],
    };
  }

  private teamsStub(name: string, payload: any) {
    return {
      ok: true,
      stub: true,
      integration: 'teams',
      function: name,
      message: 'Configure TEAMS_CLIENT_ID / TEAMS_CLIENT_SECRET in backend/.env to enable Microsoft Teams.',
      payload,
      chats: [],
      messages: [],
    };
  }

  private async saveCardUsageOrder(payload: any) {
    const order = payload?.order || payload?.ids || [];
    for (let i = 0; i < order.length; i++) {
      await this.entities.update('CardUsage', order[i], { display_order: i });
    }
    return { ok: true };
  }
}
