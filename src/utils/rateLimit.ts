import type { RequestHandler } from 'express';
import { rateLimit as expressRateLimit } from 'express-rate-limit';

/**
 * Janela fixa por IP, em memória (estado por processo).
 * Usa express-rate-limit porque o CodeQL (js/missing-rate-limiting) só reconhece
 * bibliotecas conhecidas, e um limitador próprio mantinha o alerta #39 aberto.
 *
 * @example app.get('/', rateLimit(120, 60_000), handler);
 */
export function rateLimit(max: number, windowMs: number): RequestHandler {
  return expressRateLimit({
    limit: max,
    windowMs,
    message: 'Too many requests',
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  });
}
