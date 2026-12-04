import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export interface TestApp {
  app: INestApplication;
  dataSource: DataSource;
  // Ejecuta una operación GraphQL contra POST /graphql (con token opcional)
  gql: (
    query: string,
    variables?: Record<string, unknown>,
    token?: string,
    headers?: Record<string, string>,
  ) => Promise<{ data?: any; errors?: any[] }>;
}

// Levanta la app completa contra mealmap_test y deja el esquema vacío
export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();

  const dataSource = app.get(DataSource);
  await dataSource.synchronize(true); // borra y recrea todas las tablas

  const gql: TestApp['gql'] = async (query, variables, token, headers = {}) => {
    const req = request(app.getHttpServer()).post('/graphql').set(headers);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return (await req.send({ query, variables })).body;
  };
  return { app, dataSource, gql };
}
