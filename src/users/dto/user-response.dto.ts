import { Field, ID, ObjectType } from '@nestjs/graphql';
import { Role } from '../enums/role.enum.js';

// Datos públicos de un usuario (nunca la contraseña ni el secreto del 2FA)
@ObjectType('User')
export class UserResponseDto {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  email: string;

  @Field(() => Role)
  role: Role;

  @Field(() => Boolean, { description: 'Si tiene activo el 2FA' })
  twoFAEnabled: boolean;

  @Field(() => Date, { description: 'Fecha de registro' })
  createdAt: Date;
}
