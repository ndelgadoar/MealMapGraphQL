import { UseGuards } from '@nestjs/common';
import { Field, Int, Mutation, ObjectType, Resolver } from '@nestjs/graphql';
import { SeedKeyGuard } from './seed-key.guard.js';
import { SeedService } from './seed.service.js';

@ObjectType('SeedCount')
class SeedCount {
  @Field(() => Int)
  created: number;

  @Field(() => Int)
  skipped: number;
}

@ObjectType('SeedResult')
class SeedResult {
  @Field(() => SeedCount)
  categories: SeedCount;

  @Field(() => SeedCount)
  ingredients: SeedCount;

  @Field(() => SeedCount)
  recipes: SeedCount;

  @Field(() => SeedCount)
  admin: SeedCount;
}

@Resolver()
export class SeedResolver {
  constructor(private readonly seedService: SeedService) {}

  @Mutation(() => SeedResult, {
    description:
      'Carga categorías, ingredientes, recetas y el usuario admin. Es idempotente. Exige el header x-seed-key.',
  })
  @UseGuards(SeedKeyGuard)
  seed() {
    return this.seedService.run();
  }
}
