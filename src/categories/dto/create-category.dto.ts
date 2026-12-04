import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

@InputType('CreateCategoryInput')
export class CreateCategoryDto {
  @Field(() => String, { description: 'Entre 2 y 60 caracteres, único sin distinguir mayúsculas' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name: string;
}
