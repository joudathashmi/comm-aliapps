import { Body, Controller, Get, Post, Query, UseGuards, Inject } from '@nestjs/common';
import { JwtAuthGuard } from '../common/auth.decorators';
import { IntegrationsService } from './integrations.service';

@Controller('api/integrations')
export class IntegrationsController {
  constructor(@Inject(IntegrationsService) private integrations: IntegrationsService) {}

  @Get('status')
  status() {
    return this.integrations.status();
  }

  @UseGuards(JwtAuthGuard)
  @Post('core/upload')
  uploadInfo() {
    return {
      message: 'Use POST /api/uploads with multipart field "file"',
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('core/send-email')
  sendEmail(@Body() body: any) {
    return { ok: true, stub: true, channel: 'email', body };
  }

  @UseGuards(JwtAuthGuard)
  @Post('core/send-sms')
  sendSms(@Body() body: any) {
    const configured = this.integrations.smsConfigured();
    return { ok: true, stub: !configured, sent: configured, body };
  }

  @Get('outlook/start')
  outlookStart(@Query('redirect') redirect?: string) {
    const clientId = process.env.OUTLOOK_CLIENT_ID;
    if (!clientId) {
      return {
        ok: false,
        message: 'Set OUTLOOK_CLIENT_ID and OUTLOOK_CLIENT_SECRET in backend/.env',
      };
    }
    const redirectUri = process.env.OUTLOOK_REDIRECT_URI || 'http://localhost:3000/api/integrations/outlook/callback';
    const url =
      `https://login.microsoftonline.com/common/oauth2/v2.0/authorize` +
      `?client_id=${encodeURIComponent(clientId)}` +
      `&response_type=code` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&scope=${encodeURIComponent('offline_access User.Read Mail.Read Calendars.ReadWrite')}` +
      `&state=${encodeURIComponent(redirect || '/')}`;
    return { url };
  }

  @Get('outlook/callback')
  outlookCallback(@Query() query: any) {
    return {
      ok: true,
      message: 'Exchange this code for tokens using OUTLOOK_CLIENT_SECRET on the server.',
      query,
    };
  }

  @Get('teams/status')
  teamsStatus() {
    return {
      configured: this.integrations.teamsConfigured(),
      message: 'Set TEAMS_CLIENT_ID / TEAMS_CLIENT_SECRET to enable Teams.',
    };
  }
}
