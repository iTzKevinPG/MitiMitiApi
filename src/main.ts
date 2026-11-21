import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './shared/filters/http-exception.filter';

if (process.env.NODE_ENV !== 'production') {
  void import('dotenv')
    .then((dotenv) => {
      dotenv.config();
    })
    .catch(() => {
      console.warn('dotenv not available; skipping .env load');
    });
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Railway pone un proxy delante: confiar en un salto hace que req.ip sea la IP real del visitante
  // (la última de X-Forwarded-For, la que añade Railway) y no algo que el cliente pueda inventar.
  // Sin esto, el ThrottlerGuard global veía a todos los usuarios como una sola IP.
  app.set('trust proxy', 1);
  app.use(helmet());
  // Es una API: ninguna respuesta debe salir en buscadores.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Robots-Tag', 'noindex');
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) => {
        const fieldErrors = errors.reduce<Record<string, string>>((acc, err) => {
          const constraints = err.constraints ? Object.values(err.constraints) : [];
          if (constraints.length > 0) {
            acc[err.property] = constraints[0];
          }
          return acc;
        }, {});
        return new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          fieldErrors,
        });
      },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableCors({
    origin: process.env.CORS_ALLOWED_ORIGINS
      ? process.env.CORS_ALLOWED_ORIGINS.split(',').map((origin) => origin.trim())
      : true,
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);
}

bootstrap();
