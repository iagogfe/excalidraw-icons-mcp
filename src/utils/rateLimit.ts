import type { Request, Response, NextFunction } from 'express';

// Limitador de janela fixa por IP, em memoria (sem dependencia nova).
// shortcut: estado por processo, nao compartilhado entre instancias; trocar por express-rate-limit se houver varias.
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      // varre entradas vencidas para o mapa nao crescer sem limite
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    if (++entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      res.status(429).send('Too many requests');
      return;
    }
    next();
  };
}
