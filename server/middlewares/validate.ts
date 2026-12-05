import { Request, Response, NextFunction } from 'express';
import { ZodError, ZodSchema } from 'zod';

export interface ValidationErrors {
  message: string;
  errors: Record<string, string>;
}

export const validateRequest = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req.body);
      req.body = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formattedErrors: Record<string, string> = {};
        const zError = error as any;
        if (zError.issues) {
          zError.issues.forEach((err: any) => {
            const path = err.path.join('.');
            if (!formattedErrors[path]) {
              formattedErrors[path] = err.message;
            }
          });
        }

        const responsePayload: ValidationErrors = {
          message: 'فشل التحقق من صحة البيانات',
          errors: formattedErrors,
        };
        console.error(`Validation failed for ${req.method} ${req.originalUrl}:`, { body: req.body, query: req.query, formattedErrors, originalError: error });

        return res.status(422).json(responsePayload);
      }
      
      return res.status(400).json({ message: 'طلب خاطئ' });
    }
  };
};

export const validateQuery = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req.query);
      req.query = parsed as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formattedErrors: Record<string, string> = {};
        const zError = error as any;
        if (zError.issues) {
          zError.issues.forEach((err: any) => {
            const path = err.path.join('.');
            if (!formattedErrors[path]) {
              formattedErrors[path] = err.message;
            }
          });
        }
        return res.status(422).json({ message: 'فشل التحقق من صحة البيانات', errors: formattedErrors });
      }
      return res.status(400).json({ message: 'طلب خاطئ' });
    }
  };
};
