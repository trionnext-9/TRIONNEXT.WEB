import { Module } from '@nestjs/common';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GOOGLE_OAUTH, GoogleOidcProvider } from './google-oidc.provider';

@Module({
  controllers: [AuthController],
  providers: [AuthService, { provide: GOOGLE_OAUTH, useClass: GoogleOidcProvider }],
})
export class AuthModule {}
