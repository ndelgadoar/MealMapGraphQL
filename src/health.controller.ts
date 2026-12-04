import { Controller, Get } from '@nestjs/common';

// Endpoint REST mínimo para el health check de la plataforma de despliegue
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
