export const actionTranslations: Record<string, string> = {
  'UPDATE_PAYMENT_SETTINGS': 'تحديث إعدادات الدفع',
  'CREATE_NEW_USER': 'إنشاء مستخدم جديد',
  'UPDATE_GENERAL_SETTINGS': 'تحديث الإعدادات العامة',
  'ENABLE_MAINTENANCE_MODE': 'تفعيل وضع الصيانة',
  'PAUSE_ORDERS': 'إيقاف استقبال الطلبات',
  'DISABLE_REQUESTS': 'إيقاف استقبال الطلبات',
  'UPDATE_BRANDING': 'تحديث الهوية البصرية',
  'UPDATE_INFRASTRUCTURE': 'تحديث إعدادات البنية التحتية',
  'UPDATE_CONTROL_CENTER': 'تحديث مركز التحكم',
  'UPDATE_SEO_SETTINGS': 'تحديث إعدادات SEO',
  'UPDATE_SOCIAL_LINKS': 'تحديث روابط التواصل الاجتماعي',
  'NEW_LOGIN': 'تسجيل دخول جديد',
  'SYSTEM_ERROR': 'خطأ في النظام',
  // New translations for other backend events
  'PORTFOLIO_CREATED': 'إنشاء عمل جديد في المعرض',
  'PASSWORD_CHANGED': 'تغيير كلمة المرور',
  '2FA_ENABLED': 'تفعيل المصادقة الثنائية',
  '2FA_DISABLED': 'إلغاء تفعيل المصادقة الثنائية',
  'BACKUP_CODES_GENERATED': 'إنشاء رموز احتياطية',
  'BACKUP_CODE_USED': 'استخدام رمز احتياطي',
  'PAYPAL_ORDER_CREATED': 'إنشاء طلب دفع عبر PayPal',
  'UPGRADE_APPROVED': 'الموافقة على ترقية الحساب',
  'UPGRADE_REJECTED': 'رفض ترقية الحساب',
  'SUBMIT_UPGRADE_REQUEST': 'طلب ترقية الحساب',
  'ACCOUNT_MODIFIED_BY_ADMIN': 'تعديل حساب المستخدم بواسطة الإدارة',
  'SUDO_MODE_ACTIVATED': 'تفعيل وضع التحكم الفائق (Sudo)',
  'UPDATE_SETTINGS': 'تحديث الإعدادات',
};

export const translateAction = (action: string): string => {
  return actionTranslations[action] || action;
};
