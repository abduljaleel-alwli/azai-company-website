import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';

export const activityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional().transform(val => val ? sanitizeHtml(val, { allowedTags: [], allowedAttributes: {} }) : undefined),
  action: z.string().trim().max(50).optional().transform(val => val ? sanitizeHtml(val, { allowedTags: [], allowedAttributes: {} }) : undefined),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  userId: z.string().cuid().optional(),
}).strict();
