import { Body, Controller, Get, Patch, Post, Req, UseGuards, Inject } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser, JwtAuthGuard } from '../common/auth.decorators';

@Controller('api/auth')
export class AuthController {
  constructor(@Inject(AuthService) private auth: AuthService) {}

  @Post('register')
  register(@Body() body: any) {
    return this.auth.register(body);
  }

  @Post('login')
  login(@Body() body: { email: string; password: string }) {
    return this.auth.login(body.email, body.password);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser('id') userId: string) {
    return this.auth.me(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateMe(@CurrentUser('id') userId: string, @Body() body: any) {
    return this.auth.updateMe(userId, body);
  }

  @Post('logout')
  logout() {
    return { ok: true };
  }

  @Get('public-settings')
  publicSettings() {
    return {
      id: 'local-v16',
      public_settings: {
        auth_required: true,
        app_name: 'V16 النظام الإداري الداخلي',
      },
    };
  }
}
