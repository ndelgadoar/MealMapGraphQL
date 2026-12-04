import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

// Metas diarias de macros. Todos los campos son opcionales (actualización parcial).
@InputType('UpdateMacrosInput')
export class UpdateMacrosDto {
  @Field(() => Int, { nullable: true, description: 'Calorías por día (500 a 10000)' })
  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(10000)
  dailyCalories?: number;

  @Field(() => Int, { nullable: true, description: 'Proteína por día en g (0 a 1000)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  dailyProtein?: number;

  @Field(() => Int, { nullable: true, description: 'Carbohidratos por día en g (0 a 1500)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1500)
  dailyCarbs?: number;

  @Field(() => Int, { nullable: true, description: 'Grasas por día en g (0 a 500)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(500)
  dailyFat?: number;
}
