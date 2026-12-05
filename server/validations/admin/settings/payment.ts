import { z } from 'zod';

export const paymentSettingsSchema = z.object({
  enableCod: z.boolean().optional().nullable(),
  enablePaypal: z.boolean().optional().nullable(),
  enableCybersource: z.boolean().optional().nullable(),
  paypalMode: z.enum(['sandbox', 'live']).optional(),
  paypalClientId: z.string().optional().nullable().or(z.literal('')),
  paypalClientSecret: z.string().optional().nullable().or(z.literal('')),
  paypalWebhookId: z.string().optional().nullable().or(z.literal('')),
  cybersourceMode: z.enum(['test', 'live']).optional(),
  cybersourceMerchantId: z.string().optional().nullable().or(z.literal('')),
  cybersourceKeyId: z.string().optional().nullable().or(z.literal('')),
  cybersourceSecretKey: z.string().optional().nullable().or(z.literal('')),
  cybersourceProfileId: z.string().optional().nullable().or(z.literal('')),
});
