import { ArgsType, Field } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationArgs } from '../../common/dto/pagination.args.js';

@ArgsType()
export class ListIngredientsQueryDto extends PaginationArgs {
  @Field(() => String, { nullable: true, description: 'Filtra por nombre (contiene, sin distinguir mayúsculas)' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(80)
  search?: string;
}
