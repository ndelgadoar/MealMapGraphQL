import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecipeIngredient } from '../recipes/entities/recipe-ingredient.entity.js';
import { Ingredient } from './entities/ingredient.entity.js';
import { IngredientsResolver } from './ingredients.resolver.js';
import { IngredientsService } from './ingredients.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Ingredient, RecipeIngredient])],
  providers: [IngredientsService, IngredientsResolver],
  exports: [TypeOrmModule, IngredientsService],
})
export class IngredientsModule {}
