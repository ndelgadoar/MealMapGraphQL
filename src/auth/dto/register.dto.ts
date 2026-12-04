import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

@InputType('RegisterInput')
export class RegisterDto {
  @Field(() => String)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @Field(() => String, { description: 'Entre 8 y 72 caracteres' })
  @IsString()
  @MinLength(8)
  @MaxLength(72) // límite de bcrypt
  password: string;
}
