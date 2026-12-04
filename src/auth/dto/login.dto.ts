import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches } from 'class-validator';

@InputType('LoginInput')
export class LoginDto {
  @Field(() => String)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @Field(() => String)
  @IsString()
  password: string;

  // Código de Google Authenticator; obligatorio solo si el usuario tiene 2FA activo
  @Field(() => String, { nullable: true, description: 'Código TOTP de 6 dígitos (solo si tiene 2FA activo)' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'totpCode debe ser un número de 6 dígitos' })
  totpCode?: string;
}
