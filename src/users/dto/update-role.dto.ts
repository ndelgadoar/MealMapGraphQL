import { Field, InputType } from '@nestjs/graphql';
import { IsEnum } from 'class-validator';
import { Role } from '../enums/role.enum.js';

@InputType('UpdateRoleInput')
export class UpdateRoleDto {
  @Field(() => Role)
  @IsEnum(Role)
  role: Role;
}
