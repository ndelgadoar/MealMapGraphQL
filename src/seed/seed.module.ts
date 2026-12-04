import { Module } from '@nestjs/common';
import { SeedResolver } from './seed.resolver.js';
import { SeedKeyGuard } from './seed-key.guard.js';
import { SeedService } from './seed.service.js';

@Module({
  providers: [SeedService, SeedKeyGuard, SeedResolver],
})
export class SeedModule {}
