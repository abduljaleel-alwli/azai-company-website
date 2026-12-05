import express from "express";
import prisma from "../models/prisma.js";
import { CURRENCY_CONFIG, formatMonetaryForGateway, validateMonetaryAmount } from "../../shared/currency.js";

async function getPaymentConfig() {
  const settings = await prisma.paymentSettings.findUnique({
    where: { id: "CURRENT_PAYMENT_SETTINGS" },
    select: {
      enablePaypal: true,
      paypalMode: true,
      paypalClientId: true,
      paypalClientSecret: true,
      paypalWebhookId: true
    }
  });
  
  if (!settings) {
    throw new Error("Database configuration missing: PaymentSettings not found.");
  }

  if (!settings.enablePaypal) {
    throw new Error("PayPal is not enabled in the system configuration.");
  }
  
  const mode = settings.paypalMode;
  
  if (mode !== "sandbox" && mode !== "live") {
    console.error("[CRITICAL ALERT] Invalid or missing PayPal mode in database. Emitting audit alert.");
    try {
      await prisma.auditLog.create({
        data: {
          action: "SYSTEM_ALERT",
          details: JSON.stringify({ error: "Invalid PayPal mode detected in runtime.", mode }),
          ipAddress: "SYSTEM",
          userAgent: "PAYPAL_SERVICE"
        }
      });
    } catch (e) {
      console.error("Failed to emit audit log", e);
    }
    throw new Error("Payment System Configuration Error: Invalid execution environment mode. Transaction halted.");
  }
  
  const clientId = settings.paypalClientId;
  const clientSecret = settings.paypalClientSecret;
  const webhookId = settings.paypalWebhookId;

  const apiBase = mode === "live" 
    ? "https://api-m.paypal.com" 
    : "https://api-m.sandbox.paypal.com";

  return { mode, clientId, clientSecret, webhookId, apiBase };
}

export async function getPayPalAccessToken() {
  const config = await getPaymentConfig();
  if (!config.clientId || !config.clientSecret) {
    throw new Error("PayPal credentials not configured");
  }

  const auth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const response = await fetch(`${config.apiBase}/v1/oauth2/token`, {
    method: "POST",
    body: "grant_type=client_credentials",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("PayPal Auth Error:", response.status, errText);
    throw new Error(`Failed to get PayPal access token: ${response.status} - ${errText}`);
  }
  const data = await response.json();
  return { token: data.access_token, apiBase: config.apiBase, webhookId: config.webhookId };
}

export async function createPayPalOrder(amount: number, orderId: string) {
  const { token, apiBase } = await getPayPalAccessToken();
  const numericAmount = parseFloat(amount.toString());
  const validation = validateMonetaryAmount(amount, { allowZero: false });
  if (!validation.valid) {
    throw new Error(`Invalid payment amount: ${amount} - ${validation.error}`);
  }

  const response = await fetch(`${apiBase}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: orderId,
          custom_id: orderId,
          amount: {
            currency_code: CURRENCY_CONFIG.code,
            value: formatMonetaryForGateway(validation.value),
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            shipping_preference: "NO_SHIPPING",
            user_action: "PAY_NOW"
          }
        }
      }
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("PayPal Create Order Error:", response.status, errText);
    throw new Error(`Failed to create PayPal order: ${response.status} - ${errText}`);
  }
  const data = await response.json();
  return data.id; // Returns the PayPal order ID
}

export async function capturePayPalOrder(paypalOrderId: string) {
  const { token, apiBase } = await getPayPalAccessToken();
  const response = await fetch(`${apiBase}/v2/checkout/orders/${paypalOrderId}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": `capture-${paypalOrderId}`,
      "Prefer": "return=representation"
    }
  });

  if (!response.ok) throw new Error("Failed to capture PayPal order");
  return response.json();
}

export async function verifyPayPalWebhookSignature(req: express.Request, rawBody: string) {
  const { token, apiBase, webhookId } = await getPayPalAccessToken();
  
  if (!webhookId) throw new Error("PAYPAL_WEBHOOK_ID not set");

  const response = await fetch(`${apiBase}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      transmission_id: req.headers["paypal-transmission-id"],
      transmission_time: req.headers["paypal-transmission-time"],
      cert_url: req.headers["paypal-cert-url"],
      auth_algo: req.headers["paypal-auth-algo"],
      transmission_sig: req.headers["paypal-transmission-sig"],
      webhook_id: webhookId,
      webhook_event: JSON.parse(rawBody)
    })
  });

  if (!response.ok) return false;
  const data = await response.json();
  return data.verification_status === "SUCCESS";
}
