import { Body, Controller, HttpCode, Ip, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { LoginSchema, RegisterSchema } from '@trionnext/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { AuthService } from './auth.service';

class RegisterDto extends createZodDto(RegisterSchema) {}
class LoginDto extends createZodDto(LoginSchema) {}
class OAuthStartDto extends createZodDto(z.object({ redirectUri: z.url() })) {}
class OAuthCallbackDto extends createZodDto(
  z.object({
    code: z.string().min(1).max(2048),
    codeVerifier: z.string().min(43).max(128),
    nonce: z.string().min(16).max(256),
    redirectUri: z.url(),
  }),
) {}

/**
 * เรียกจาก server ของหน้าเว็บเท่านั้น (server action / route handler) — เว็บเป็นคนตั้ง cookie และเก็บ state/PKCE
 * Google redirect กลับมาที่หน้าเว็บ `/auth/callback/google` (ตาม docs/01) แล้วเว็บส่ง code มาแลกที่นี่
 */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() body: RegisterDto, @Ip() ip: string) {
    return this.auth.register(body, ip);
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto) {
    return this.auth.login(body);
  }

  @Post('oauth/google/start')
  @HttpCode(200)
  googleStart(@Body() body: OAuthStartDto) {
    return this.auth.googleStart(body.redirectUri);
  }

  @Post('oauth/google/callback')
  @HttpCode(200)
  googleCallback(@Body() body: OAuthCallbackDto, @Ip() ip: string) {
    return this.auth.googleCallback(body, ip);
  }
}
