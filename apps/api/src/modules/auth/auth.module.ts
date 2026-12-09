import { MfaController } from './mfa/mfa.controller.js';
import { MfaService } from './mfa/mfa.service.js';
import { Global, Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';
import { TokenService } from './token.service.js';
import { VerificationService } from './verification.service.js';

@Global()
@Module({
  imports: [UsersModule],
  controllers: [AuthController, MfaController],
  providers: [
    AuthService,
    PasswordService,
    SessionService,
    TokenService,
    VerificationService,
    MfaService,
  ],
  exports: [PasswordService, SessionService, TokenService, VerificationService, MfaService],
})
export class AuthModule {}
