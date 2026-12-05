import { Request, Response, NextFunction } from 'express';

const idempotencyStore = new Map<string, { timestamp: number; response: any }>();

export const checkIdempotency = (req: Request, res: Response, next: NextFunction) => {
  const idempotencyKey = req.headers['x-idempotency-key'] as string;
  if (idempotencyKey) {
    const cachedResponse = idempotencyStore.get(idempotencyKey);
    if (cachedResponse && Date.now() - cachedResponse.timestamp < 300000) {
      return res.json(cachedResponse.response);
    }
  }
  next();
};

export const saveIdempotency = (req: Request, response: any) => {
  const idempotencyKey = req.headers['x-idempotency-key'] as string;
  if (idempotencyKey) {
    idempotencyStore.set(idempotencyKey, { timestamp: Date.now(), response });
    if (idempotencyStore.size > 1000) {
      const oldest = Array.from(idempotencyStore.keys())[0];
      idempotencyStore.delete(oldest);
    }
  }
};
