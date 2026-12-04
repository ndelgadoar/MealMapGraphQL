import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType('LoginPayload')
export class LoginPayload {
  @Field(() => String, { description: 'JWT para enviar como Authorization: Bearer <token>' })
  accessToken: string;
}

@ObjectType('TwoFactorSetup')
export class TwoFactorSetupPayload {
  @Field(() => String, { description: 'Clave para escribir a mano en la app de autenticación' })
  secret: string;

  @Field(() => String)
  otpauthUrl: string;

  @Field(() => String, { description: 'Imagen PNG del QR en formato data URL' })
  qrCode: string;
}

@ObjectType('MessagePayload')
export class MessagePayload {
  @Field(() => String)
  message: string;
}
