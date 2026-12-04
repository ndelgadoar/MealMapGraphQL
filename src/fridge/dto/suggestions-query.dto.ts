import { ArgsType, Field, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

@ArgsType()
export class SuggestionsQueryDto {
  @Field(() => Int, {
    nullable: true,
    defaultValue: 0,
    description:
      'Cuántos ingredientes pueden faltar (0 a 5). Con 0 solo salen las recetas que se pueden preparar completas',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  maxMissing?: number;
}
