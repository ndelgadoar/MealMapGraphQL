import { Field, InputType } from '@nestjs/graphql';
import { IsString, Matches } from 'class-validator';

@InputType('Verify2faInput')
export class Verify2faDto {
  @Field(() => String, { description: 'Código de 6 dígitos de Google Authenticator' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code debe ser un número de 6 dígitos' })
  code: string;
}
