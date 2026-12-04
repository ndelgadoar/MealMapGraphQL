import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../enums/role.enum.js';

// Lo usa el superadmin (ADMIN) para crear usuarios con cualquier rol
@InputType('CreateUserInput')
export class CreateUserDto {
  @Field(() => String)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @Field(() => String, { description: 'Entre 8 y 72 caracteres' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @Field(() => Role, { nullable: true, defaultValue: Role.USER })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
