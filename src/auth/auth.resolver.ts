import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { UserResponseDto } from '../users/dto/user-response.dto.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import {
  LoginPayload,
  MessagePayload,
  TwoFactorSetupPayload,
} from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { Verify2faDto } from './dto/verify-2fa.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from './interfaces/jwt-payload.interface.js';
import { TwoFactorService } from './two-factor.service.js';

@Resolver()
export class AuthResolver {
  constructor(
    private readonly authService: AuthService,
    private readonly twoFactorService: TwoFactorService,
    private readonly usersService: UsersService,
  ) {}

  @Mutation(() => UserResponseDto, {
    description: 'Registra un usuario nuevo con rol USER (público). Falla con CONFLICT si el email ya existe.',
  })
  async register(@Args('input') input: RegisterDto): Promise<UserResponseDto> {
    const { id } = await this.authService.register(input);
    return this.usersService.findPublicById(id);
  }

  @Mutation(() => LoginPayload, {
    description: 'Inicia sesión y devuelve el JWT. Si el usuario tiene 2FA, hay que enviar totpCode.',
  })
  login(@Args('input') input: LoginDto): Promise<LoginPayload> {
    return this.authService.login(input);
  }

  @Mutation(() => Boolean, { description: 'Cierra la sesión: invalida el token actual.' })
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() user: AuthenticatedUser): Promise<boolean> {
    await this.authService.logout(user);
    return true;
  }

  @Mutation(() => TwoFactorSetupPayload, {
    description: 'Paso 1 del 2FA: genera el secreto y el QR. Todavía no lo activa.',
  })
  @UseGuards(JwtAuthGuard)
  enableTwoFactor(@CurrentUser() user: AuthenticatedUser) {
    return this.twoFactorService.enable(user.id);
  }

  @Mutation(() => MessagePayload, {
    description: 'Paso 2 del 2FA: confirma con un código válido y activa el 2FA.',
  })
  @UseGuards(JwtAuthGuard)
  async verifyTwoFactor(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: Verify2faDto,
  ): Promise<MessagePayload> {
    await this.twoFactorService.verifyAndActivate(user.id, input.code);
    return { message: '2FA activado' };
  }
}
