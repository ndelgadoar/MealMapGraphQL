import { ArgsType, Field } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

@ArgsType()
export class ListIngredientsQueryDto {
  @Field(() => String, { nullable: true, description: 'Filtra por nombre (contiene, sin distinguir mayúsculas)' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(80)
  search?: string;
}
