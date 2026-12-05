import nodemailer from 'nodemailer';
import sanitizeHtml from 'sanitize-html';
import prisma from '../models/prisma.js';

const sanitizeText = (input: string) => {
  return sanitizeHtml(input || '', {
    allowedTags: [],
    allowedAttributes: {},
  });
};

/**
 * Universal Base URL Resolver for Email Dispatch (Compliant with Global Email Clients)
 */
export const getBaseAppUrl = (): string => {
  const envUrl = process.env.APP_URL || process.env.SITE_URL || process.env.PUBLIC_URL || process.env.ORIGIN;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    let clean = envUrl.trim().replace(/\/+$/, '');
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = `https://${clean}`;
    }
    return clean;
  }
  return 'http://localhost:3000';
};

/**
 * Robust Absolute URL Formatter for Email Assets (Ensuring Logos & Images render in Gmail, Outlook, Apple Mail)
 */
export const formatAbsoluteUrl = (pathOrUrl: string | null | undefined, baseUrl?: string): string => {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return '';
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return '';

  // Already absolute URLs or Base64 Data URIs
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }

  const base = (baseUrl || getBaseAppUrl()).replace(/\/+$/, '');
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${cleanPath}`;
};

const createTransporter = async () => {
  const settings = await prisma.infrastructureSettings.findUnique({ 
    where: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" }
  });
  
  if (!settings) {
    throw new Error('Database configuration missing: InfrastructureSettings not found.');
  }

  const { smtpHost, smtpPort, smtpUser, smtpPass } = settings;

  if (!smtpHost || !smtpPort || !smtpUser || !smtpPass) {
    throw new Error('Database configuration missing: Incomplete SMTP credentials in InfrastructureSettings.');
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465, // Usually secure for 465, false for 587
    auth: { user: smtpUser, pass: smtpPass },
    connectionTimeout: 10000, // 10 seconds timeout for resilience
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });

  return transporter;
};

export const sendPasswordResetEmail = async (email: string, token: string) => {
  const sanitizedEmail = sanitizeText(email);
  const appUrl = getBaseAppUrl();
  const resetUrl = `${appUrl}/reset-password?token=${token}`;
  
  try {
    const [infraSettings, siteSettings] = await Promise.all([
      prisma.infrastructureSettings.findUnique({
        where: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" },
        select: { emailFrom: true }
      }),
      prisma.siteSettings.findUnique({ where: { id: "CURRENT_SITE_SETTINGS" } }),
    ]);

    const siteName = siteSettings?.siteName?.trim() || 'شركة AZAI';
    const rawLogo = siteSettings?.logo?.trim() || '';
    const absoluteLogoUrl = rawLogo ? formatAbsoluteUrl(rawLogo, appUrl) : '';
    const fromAddress = infraSettings?.emailFrom || `"${siteName}" <support@azai.com>`;
    const currentYear = new Date().getFullYear();

    const mailOptions = {
      from: fromAddress,
      to: sanitizedEmail,
      subject: `طلب استعادة كلمة المرور - ${siteName}`,
      text: `لقد طلبت استعادة كلمة المرور الخاصة بك في ${siteName}.\nيرجى النقر على الرابط التالي لإعادة تعيين كلمة المرور: ${resetUrl}\n\nإذا لم تقم بهذا الطلب، يرجى تجاهل هذه الرسالة. ينتهي الرابط خلال 15 دقيقة.`,
      html: `
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>استعادة كلمة المرور</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; direction: rtl; text-align: right; color: #1e293b;">
          <div style="max-width: 560px; margin: 30px auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);">
            <!-- Brand Header -->
            <div style="padding: 28px 32px 20px 32px; border-bottom: 1px solid #f1f5f9; text-align: center;">
              ${absoluteLogoUrl ? `
                <a href="${appUrl}" target="_blank" style="text-decoration: none; display: inline-block;">
                  <img src="${absoluteLogoUrl}" alt="${siteName}" style="max-height: 46px; max-width: 220px; object-fit: contain; margin-bottom: 6px; border: 0;">
                </a>
              ` : `
                <a href="${appUrl}" target="_blank" style="text-decoration: none; display: inline-block;">
                  <h1 style="margin: 0; font-size: 20px; font-weight: 800; color: #0f172a;">${siteName}</h1>
                </a>
              `}
            </div>

            <!-- Content -->
            <div style="padding: 32px 32px 24px 32px;">
              <h2 style="margin: 0 0 14px 0; font-size: 20px; font-weight: 700; color: #0f172a; text-align: center;">استعادة كلمة المرور</h2>
              <p style="color: #475569; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
                لقد تلقينا طلباً لإعادة تعيين كلمة المرور لحسابك المسجل بهذا البريد. يمكنك تعيين كلمة مرور جديدة بالنقر على الزر التالي:
              </p>
              
              <div style="text-align: center; margin: 28px 0;">
                <a href="${resetUrl}" style="display: inline-block; padding: 12px 32px; background-color: #0f172a; color: #ffffff; font-weight: 600; text-decoration: none; border-radius: 12px; font-size: 14px; box-shadow: 0 4px 10px rgba(15, 23, 42, 0.15);">
                  إعادة تعيين كلمة المرور
                </a>
              </div>

              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; font-size: 12px; color: #64748b; line-height: 1.6;">
                ⚠️ <strong>تنبيه أمني:</strong> ينتهي هذا الرابط تلقائياً بعد 15 دقيقة لضمان حماية حسابك. إذا لم تقم بهذا الطلب بنفسك، يمكنك تجاهل هذه الرسالة ولن يتم إجراء أي تغيير.
              </div>
            </div>

            <!-- Footer -->
            <div style="background-color: #f8fafc; padding: 20px 32px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #94a3b8;">
              جميع الحقوق محفوظة © ${currentYear} <strong>${siteName}</strong>.
            </div>
          </div>
        </body>
        </html>
      `,
    };

    if (!infraSettings || !infraSettings.smtpHost || !infraSettings.smtpUser) {
      console.log(`[SECURE MAIL LOG] Simulation log for password reset email to ${sanitizedEmail}: ${resetUrl}`);
      return;
    }

    const transporter = await createTransporter();
    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error('[SECURE MAIL LOG] Failed to send password reset email:', error);
  }
};

export const sendVerificationEmail = async (email: string, token: string, name?: string) => {
  const sanitizedName = sanitizeText(name || 'عزيزي العميل');
  const sanitizedEmail = sanitizeText(email);
  const appUrl = getBaseAppUrl();
  const verifyUrl = `${appUrl}/verify-email?token=${token}`;

  try {
    const [infraSettings, siteSettings] = await Promise.all([
      prisma.infrastructureSettings.findUnique({
        where: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" },
        select: { emailFrom: true }
      }),
      prisma.siteSettings.findUnique({ where: { id: "CURRENT_SITE_SETTINGS" } }),
    ]);

    const siteName = siteSettings?.siteName?.trim() || 'شركة AZAI';
    const rawLogo = siteSettings?.logo?.trim() || '';
    const absoluteLogoUrl = rawLogo ? formatAbsoluteUrl(rawLogo, appUrl) : '';
    const fromAddress = infraSettings?.emailFrom || `"${siteName}" <no-reply@azai.com>`;
    const currentYear = new Date().getFullYear();

    const mailOptions = {
      from: fromAddress,
      to: sanitizedEmail,
      subject: `تأكيد البريد الإلكتروني - ${siteName}`,
      text: `مرحباً ${sanitizedName}،\n\nشكراً لتسجيلك في ${siteName}. يرجى تأكيد بريدك الإلكتروني بالنقر على الرابط التالي:\n${verifyUrl}\n\nينتهي رابط التفعيل خلال 24 ساعة.\nإذا لم تقم بإنشاء هذا الحساب، يمكنك تجاهل هذا البريد.`,
      html: `
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>تأكيد الحساب</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; direction: rtl; text-align: right; color: #1e293b;">
          <div style="max-width: 560px; margin: 30px auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);">
            <!-- Brand Header -->
            <div style="padding: 28px 32px 20px 32px; border-bottom: 1px solid #f1f5f9; text-align: center;">
              ${absoluteLogoUrl ? `
                <a href="${appUrl}" target="_blank" style="text-decoration: none; display: inline-block;">
                  <img src="${absoluteLogoUrl}" alt="${siteName}" style="max-height: 46px; max-width: 220px; object-fit: contain; margin-bottom: 6px; border: 0;">
                </a>
              ` : `
                <a href="${appUrl}" target="_blank" style="text-decoration: none; display: inline-block;">
                  <h1 style="margin: 0; font-size: 20px; font-weight: 800; color: #0f172a;">${siteName}</h1>
                </a>
              `}
            </div>

            <!-- Content -->
            <div style="padding: 32px 32px 24px 32px;">
              <h2 style="margin: 0 0 14px 0; font-size: 20px; font-weight: 700; color: #0f172a; text-align: center;">تأكيد البريد الإلكتروني</h2>
              <p style="color: #475569; font-size: 14px; line-height: 1.6; margin-bottom: 20px;">
                مرحباً <strong>${sanitizedName}</strong>، يسعدنا انضمامك إلى ${siteName}. يرجى تأكيد بريدك الإلكتروني للبدء بالاستفادة من كافة المزايا والدورات.
              </p>
              
              <div style="text-align: center; margin: 28px 0;">
                <a href="${verifyUrl}" style="display: inline-block; padding: 12px 32px; background-color: #0f172a; color: #ffffff; font-weight: 600; text-decoration: none; border-radius: 12px; font-size: 14px; box-shadow: 0 4px 10px rgba(15, 23, 42, 0.15);">
                  تأكيد البريد الإلكتروني الآن
                </a>
              </div>

              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; font-size: 12px; color: #64748b; line-height: 1.6;">
                ملاحظة: ينتهي هذا الرابط تلقائياً بعد 24 ساعة. إذا لم تقم بإنشاء الحساب، يمكنك تجاهل هذا البريد بأمان.
              </div>
            </div>

            <!-- Footer -->
            <div style="background-color: #f8fafc; padding: 20px 32px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #94a3b8;">
              جميع الحقوق محفوظة © ${currentYear} <strong>${siteName}</strong>.
            </div>
          </div>
        </body>
        </html>
      `,
    };

    if (!infraSettings || !infraSettings.smtpHost || !infraSettings.smtpUser) {
      console.log(`[SECURE MAIL DISPATCH] SMTP settings incomplete in DB. Simulation log for verification email to ${sanitizedEmail}: ${verifyUrl}`);
      return;
    }

    const transporter = await createTransporter();
    await transporter.sendMail(mailOptions);
    console.log(`[SECURE MAIL DISPATCH] Verification email successfully sent to ${sanitizedEmail}`);
  } catch (error) {
    console.error('[SECURE MAIL LOG] Verification email delivery notice:', error);
  }
};

export const dispatchVerificationEmailAsync = (email: string, token: string, name?: string) => {
  setImmediate(() => {
    sendVerificationEmail(email, token, name).catch((err) => {
      console.error('[ASYNC MAIL ERROR] Failed background verification mail dispatch:', err);
    });
  });
};

export interface OrderConfirmationEmailItem {
  title: string;
  itemType?: string;
  quantity: number;
  price: number;
  image?: string;
}

export interface OrderConfirmationEmailPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerCity?: string;
  customerAddress?: string;
  paymentGateway?: string;
  paymentStatus?: string;
  orderStatus?: string;
  subtotal: number;
  discountAmount?: number;
  shippingFee?: number;
  taxAmount?: number;
  taxName?: string;
  taxNumber?: string;
  grandTotal: number;
  currencySymbol?: string;
  items: OrderConfirmationEmailItem[];
  rawPassword?: string | null;
  hasCourses?: boolean;
  appUrl?: string;
}

/**
 * World-class Dynamic Order Confirmation Email Generator
 * Apple & Stripe inspired luxury responsive HTML template with absolute asset URLs
 */
export const sendOrderConfirmationEmail = async (payload: OrderConfirmationEmailPayload) => {
  const sanitizedCustomerEmail = sanitizeText(payload.customerEmail);
  if (!sanitizedCustomerEmail || !sanitizedCustomerEmail.includes('@')) {
    console.warn('[MAIL SERVICE] Invalid or missing customer email for order confirmation:', payload.customerEmail);
    return;
  }

  try {
    const [infraSettings, siteSettings, taxSettings] = await Promise.all([
      prisma.infrastructureSettings.findUnique({
        where: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" },
        select: { emailFrom: true }
      }),
      prisma.siteSettings.findUnique({ where: { id: "CURRENT_SITE_SETTINGS" } }),
      prisma.taxSettings.findUnique({ where: { id: "CURRENT_TAX_SETTINGS" } }),
    ]);

    const appUrl = (payload.appUrl || getBaseAppUrl()).replace(/\/+$/, '');
    const siteName = siteSettings?.siteName?.trim() || 'شركة AZAI';
    const rawLogo = siteSettings?.logo?.trim() || '';
    const absoluteLogoUrl = rawLogo ? formatAbsoluteUrl(rawLogo, appUrl) : '';
    const supportEmail = siteSettings?.email?.trim() || infraSettings?.emailFrom || 'support@azai.com';
    const supportPhone = siteSettings?.phone?.trim() || '';
    const currency = payload.currencySymbol || siteSettings?.defaultCurrencySymbol || '₪';
    const fromAddress = infraSettings?.emailFrom || `"${siteName}" <orders@azai.com>`;
    const currentYear = new Date().getFullYear();

    const orderNumber = payload.orderNumber || payload.orderId;
    const orderDate = new Intl.DateTimeFormat('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date());

    const customerName = sanitizeText(payload.customerName || 'العميل الكريم');
    const customerPhone = sanitizeText(payload.customerPhone || '');
    const customerCity = sanitizeText(payload.customerCity || '');
    const customerAddress = sanitizeText(payload.customerAddress || '');

    const gatewayMap: Record<string, string> = {
      CYBERSOURCE: 'البطاقة الائتمانية / البنك العربي',
      PAYPAL: 'بايبال (PayPal)',
      COD: 'الدفع عند الاستلام',
    };
    const paymentGatewayLabel = gatewayMap[payload.paymentGateway?.toUpperCase() || ''] || payload.paymentGateway || 'دفع إلكتروني';

    const isPaid = payload.paymentStatus === 'COMPLETED';
    const paymentStatusBadge = isPaid
      ? '<span style="background-color: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 600;">مدفوع ومكتمل</span>'
      : '<span style="background-color: #fffbeb; color: #d97706; border: 1px solid #fde68a; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 600;">بانتظار الدفع / عند الاستلام</span>';

    // Build items HTML table rows with optional absolute item image
    const itemsHtml = (payload.items || []).map((item) => {
      const isCourse = item.itemType === 'COURSE';
      const itemTitle = sanitizeText(item.title || 'عنصر في الطلب');
      const itemPrice = Number(item.price || 0);
      const itemQty = Number(item.quantity || 1);
      const itemTotal = itemPrice * itemQty;
      const rawImage = item.image?.trim();
      const absoluteItemImage = rawImage ? formatAbsoluteUrl(rawImage, appUrl) : '';

      const typeBadge = isCourse
        ? '<span style="background-color: #eff6ff; color: #1d4ed8; font-size: 11px; padding: 2px 8px; border-radius: 6px; font-weight: 500;">دورة تدريبية</span>'
        : '<span style="background-color: #f5f5f4; color: #44403c; font-size: 11px; padding: 2px 8px; border-radius: 6px; font-weight: 500;">منتج مادي</span>';

      return `
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 14px 12px; text-align: right; vertical-align: middle;">
            <table style="border-collapse: collapse; border: 0;">
              <tr>
                ${absoluteItemImage ? `
                  <td style="padding-left: 10px; vertical-align: middle;">
                    <img src="${absoluteItemImage}" alt="${itemTitle}" style="width: 44px; height: 44px; border-radius: 8px; object-fit: cover; border: 1px solid #e2e8f0; display: block;">
                  </td>
                ` : ''}
                <td style="vertical-align: middle;">
                  <div style="font-weight: 600; color: #1e293b; font-size: 14px; margin-bottom: 4px;">${itemTitle}</div>
                  <div>${typeBadge}</div>
                </td>
              </tr>
            </table>
          </td>
          <td style="padding: 14px 12px; text-align: center; vertical-align: middle; color: #64748b; font-size: 13px;">
            ${itemQty}
          </td>
          <td style="padding: 14px 12px; text-align: left; vertical-align: middle; font-weight: 600; color: #0f172a; font-size: 14px; direction: ltr;">
            ${itemTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}
          </td>
        </tr>
      `;
    }).join('');

    // Guest auto-registration credentials callout
    const credentialsCalloutHtml = payload.rawPassword ? `
      <div style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; margin: 24px 0;">
        <div style="display: flex; align-items: center; margin-bottom: 12px;">
          <span style="font-size: 18px; margin-left: 8px;">🔑</span>
          <strong style="color: #0f172a; font-size: 15px;">تم إنشاء حساب لك تلقائياً للوصول لمشترياتك</strong>
        </div>
        <p style="color: #475569; font-size: 13px; line-height: 1.6; margin: 0 0 14px 0;">
          لتمكينك من متابعة شحناتك والوصول الفوري لدوراتك في أي وقت، تم إنشاء حسابك بالبيانات التالية:
        </p>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          <tr>
            <td style="padding: 10px 14px; color: #64748b; font-size: 12px; border-bottom: 1px solid #f1f5f9; width: 35%;">البريد الإلكتروني:</td>
            <td style="padding: 10px 14px; color: #0f172a; font-weight: 600; font-size: 13px; border-bottom: 1px solid #f1f5f9; direction: ltr; text-align: right;">${sanitizedCustomerEmail}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; color: #64748b; font-size: 12px; width: 35%;">كلمة المرور المؤقتة:</td>
            <td style="padding: 10px 14px; color: #0f172a; font-family: monospace; font-weight: 700; font-size: 14px; background: #fafaf9; direction: ltr; text-align: right;">${sanitizeText(payload.rawPassword)}</td>
          </tr>
        </table>
        <div style="font-size: 12px; color: #64748b; margin-bottom: 12px;">
          💡 <em>ملاحظة هامة: يمكنك تغيير كلمة المرور في أي وقت بعد الدخول من خلال إعدادات حسابك على: </em>
          <a href="${appUrl}/dashboard/account" target="_blank" style="color: #2563eb; font-weight: 600; text-decoration: underline;">الملف الشخصي</a>
        </div>
        <div style="text-align: center; margin-top: 14px;">
          <a href="${appUrl}/login" target="_blank" style="display: inline-block; padding: 10px 24px; background-color: #0f172a; color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 13px; font-weight: 600;">
            تسجيل الدخول إلى حسابي
          </a>
        </div>
      </div>
    ` : '';

    // LMS Quick Access Callout
    const lmsCalloutHtml = payload.hasCourses ? `
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 16px; padding: 18px 20px; margin: 20px 0; text-align: center;">
        <div style="color: #166534; font-weight: 700; font-size: 15px; margin-bottom: 6px;">
          🎓 دوراتك التدريبية جاهزة للبدء الآن!
        </div>
        <p style="color: #15803d; font-size: 13px; margin: 0 0 14px 0;">
          تم تفعيل اشتراكك الفوري في منصة التعلم. يمكنك مشاهدة الدروس والمحاضرات في أي وقت ومن أي جهاز.
        </p>
        <a href="${appUrl}/dashboard/courses" target="_blank" style="display: inline-block; padding: 10px 24px; background-color: #16a34a; color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 13px; font-weight: 600;">
          بدء التعلم ومشاهدة الدورات الآن
        </a>
      </div>
    ` : '';

    const taxDetailsHtml = payload.taxAmount && payload.taxAmount > 0 ? `
      <tr style="color: #64748b; font-size: 13px;">
        <td style="padding: 6px 0; text-align: right;">${payload.taxName || taxSettings?.taxName || 'ضريبة القيمة المضافة (VAT)'}:</td>
        <td style="padding: 6px 0; text-align: left; font-weight: 600; color: #334155; direction: ltr;">
          ${Number(payload.taxAmount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}
        </td>
      </tr>
    ` : '';

    const discountDetailsHtml = payload.discountAmount && payload.discountAmount > 0 ? `
      <tr style="color: #059669; font-size: 13px;">
        <td style="padding: 6px 0; text-align: right;">الخصم المطبق:</td>
        <td style="padding: 6px 0; text-align: left; font-weight: 600; direction: ltr;">
          -${Number(payload.discountAmount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}
        </td>
      </tr>
    ` : '';

    const shippingDetailsHtml = payload.shippingFee !== undefined ? `
      <tr style="color: #64748b; font-size: 13px;">
        <td style="padding: 6px 0; text-align: right;">الشحن والتوصيل:</td>
        <td style="padding: 6px 0; text-align: left; font-weight: 600; color: #334155; direction: ltr;">
          ${payload.shippingFee === 0 ? 'مجاني' : `${Number(payload.shippingFee).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`}
        </td>
      </tr>
    ` : '';

    const htmlBody = `
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>تأكيد طلبك #${orderNumber} | ${siteName}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; direction: rtl; text-align: right; color: #1e293b;">
        <div style="max-width: 640px; margin: 30px auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);">
          
          <!-- Brand Header with Absolute URL Logo -->
          <div style="background-color: #ffffff; padding: 28px 32px 20px 32px; border-bottom: 1px solid #f1f5f9; text-align: center;">
            ${absoluteLogoUrl ? `
              <a href="${appUrl}" target="_blank" style="text-decoration: none; display: inline-block;">
                <img src="${absoluteLogoUrl}" alt="${siteName}" style="max-height: 48px; max-width: 220px; object-fit: contain; margin-bottom: 8px; border: 0; display: inline-block;">
              </a>
            ` : `
              <a href="${appUrl}" target="_blank" style="text-decoration: none; display: inline-block;">
                <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #0f172a; text-decoration: none;">${siteName}</h1>
              </a>
            `}
            <div style="font-size: 13px; color: #64748b; margin-top: 4px;">إشعار تأكيد واستلام الطلب</div>
          </div>

          <!-- Hero Confirmation Banner -->
          <div style="padding: 32px 32px 20px 32px; text-align: center;">
            <div style="display: inline-block; width: 56px; height: 56px; line-height: 56px; background-color: #ecfdf5; border-radius: 50%; color: #059669; font-size: 26px; margin-bottom: 14px;">
              ✓
            </div>
            <h2 style="margin: 0 0 8px 0; font-size: 22px; font-weight: 700; color: #0f172a;">شكراً لك، تم تأكيد طلبك بنجاح!</h2>
            <p style="margin: 0; font-size: 14px; color: #64748b; line-height: 1.6;">
              مرحباً <strong>${customerName}</strong>، يسعدنا إبلاغك باستلام وتأكيد طلبك في المنصة.
            </p>
          </div>

          <!-- Order Reference Card -->
          <div style="margin: 0 32px 24px 32px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px 20px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr>
                <td style="padding: 4px 0; color: #64748b; width: 35%;">رقم الطلب:</td>
                <td style="padding: 4px 0; font-family: monospace; font-weight: 700; color: #0f172a; direction: ltr; text-align: right;">${orderNumber}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b;">تاريخ العملية:</td>
                <td style="padding: 4px 0; color: #334155;">${orderDate}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b;">طريقة الدفع:</td>
                <td style="padding: 4px 0; color: #334155;">${paymentGatewayLabel}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b;">حالة الدفع:</td>
                <td style="padding: 4px 0;">${paymentStatusBadge}</td>
              </tr>
            </table>
          </div>

          <!-- Credentials Box if guest account generated -->
          <div style="padding: 0 32px;">
            ${credentialsCalloutHtml}
            ${lmsCalloutHtml}
          </div>

          <!-- Items Table -->
          <div style="padding: 0 32px 24px 32px;">
            <h3 style="font-size: 15px; font-weight: 700; color: #0f172a; margin: 0 0 12px 0; padding-bottom: 8px; border-bottom: 1px solid #f1f5f9;">
              تفاصيل العناصر المشتراة
            </h3>
            <table style="width: 100%; border-collapse: collapse;">
              <thead>
                <tr style="background-color: #f8fafc; color: #64748b; font-size: 12px;">
                  <th style="padding: 10px 12px; text-align: right; font-weight: 600; border-radius: 8px 0 0 8px;">العنصر</th>
                  <th style="padding: 10px 12px; text-align: center; font-weight: 600;">الكمية</th>
                  <th style="padding: 10px 12px; text-align: left; font-weight: 600; border-radius: 0 8px 8px 0;">السعر</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>

            <!-- Financial Calculation Box -->
            <div style="margin-top: 16px; padding: 16px 20px; background-color: #fafaf9; border-radius: 12px; border: 1px solid #f5f5f4;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr style="color: #64748b; font-size: 13px;">
                  <td style="padding: 6px 0; text-align: right;">المجموع الفرعي:</td>
                  <td style="padding: 6px 0; text-align: left; font-weight: 600; color: #334155; direction: ltr;">
                    ${Number(payload.subtotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}
                  </td>
                </tr>
                ${discountDetailsHtml}
                ${shippingDetailsHtml}
                ${taxDetailsHtml}
                <tr style="border-top: 1px solid #e7e5e4;">
                  <td style="padding: 12px 0 0 0; text-align: right; font-size: 16px; font-weight: 800; color: #0f172a;">المبلغ الإجمالي:</td>
                  <td style="padding: 12px 0 0 0; text-align: left; font-size: 18px; font-weight: 800; color: #0f172a; direction: ltr;">
                    ${Number(payload.grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}
                  </td>
                </tr>
              </table>
            </div>
          </div>

          <!-- Customer & Delivery Info -->
          ${(customerCity || customerAddress || customerPhone) ? `
            <div style="margin: 0 32px 28px 32px; padding: 18px 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; font-size: 13px;">
              <div style="font-weight: 700; color: #0f172a; margin-bottom: 10px;">📍 عنوان وبيانات التوصيل:</div>
              <div style="color: #475569; line-height: 1.6;">
                <strong>المستلم:</strong> ${customerName}<br>
                ${customerPhone ? `<strong>الهاتف:</strong> <span dir="ltr">${customerPhone}</span><br>` : ''}
                ${customerCity ? `<strong>المدينة:</strong> ${customerCity}<br>` : ''}
                ${customerAddress ? `<strong>العنوان:</strong> ${customerAddress}` : ''}
              </div>
            </div>
          ` : ''}

          <!-- View in Portal CTA -->
          <div style="padding: 0 32px 32px 32px; text-align: center;">
            <a href="${appUrl}/dashboard/orders" target="_blank" style="display: inline-block; padding: 14px 36px; background-color: #0f172a; color: #ffffff; font-weight: 700; font-size: 14px; text-decoration: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.15);">
              عرض تفاصيل وتتبع الطلب في حسابك
            </a>
          </div>

          <!-- Footer -->
          <div style="background-color: #f8fafc; padding: 24px 32px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #94a3b8; line-height: 1.6;">
            <p style="margin: 0 0 8px 0;">
              إذا كان لديك أي استفسار، يسعدنا تواصلك معنا عبر البريد: <a href="mailto:${supportEmail}" style="color: #2563eb; text-decoration: none;">${supportEmail}</a>
              ${supportPhone ? ` أو الهاتف: <span dir="ltr">${supportPhone}</span>` : ''}
            </p>
            <p style="margin: 0;">
              جميع الحقوق محفوظة © ${currentYear} <strong>${siteName}</strong>.
            </p>
          </div>

        </div>
      </body>
      </html>
    `;

    const mailOptions = {
      from: fromAddress,
      to: sanitizedCustomerEmail,
      subject: `تأكيد استلام طلبك #${orderNumber} - ${siteName}`,
      text: `مرحباً ${customerName}،\n\nشكراً لتسوقك معنا في ${siteName}. تم استلام وتأكيد طلبك بنجاح.\n\nرقم الطلب: ${orderNumber}\nالمبلغ الإجمالي: ${payload.grandTotal} ${currency}\nطريقة الدفع: ${paymentGatewayLabel}\n\nيمكنك مراجعة طلبك عبر الرابط التالي:\n${appUrl}/dashboard/orders\n\nشكراً لثقتكم بنا!`,
      html: htmlBody,
    };

    if (!infraSettings || !infraSettings.smtpHost || !infraSettings.smtpUser) {
      console.log(`[ORDER EMAIL DISPATCH - SIMULATION] SMTP not configured in DB. Order confirmation email simulated for ${sanitizedCustomerEmail} (Order #${orderNumber}, Total: ${payload.grandTotal} ${currency})`);
      return;
    }

    const transporter = await createTransporter();
    await transporter.sendMail(mailOptions);
    console.log(`[ORDER EMAIL DISPATCH] Successfully sent order confirmation email to ${sanitizedCustomerEmail} for order #${orderNumber}`);
  } catch (error) {
    console.error('[ORDER EMAIL DISPATCH ERROR] Failed to send order confirmation email:', error);
  }
};

export const dispatchOrderConfirmationEmailAsync = (payload: OrderConfirmationEmailPayload) => {
  setImmediate(() => {
    sendOrderConfirmationEmail(payload).catch((err) => {
      console.error('[ASYNC ORDER MAIL ERROR] Failed background order confirmation email dispatch:', err);
    });
  });
};



