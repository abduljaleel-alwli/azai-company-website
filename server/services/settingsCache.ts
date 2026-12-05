import prisma from "../models/prisma.js";

let settingsCache = {
  maintenanceMode: false,
  maintenanceMessage: "الموقع تحت الصيانة ونعود لكم قريباً",
  allowNewRegistrations: true,
  pauseOrders: false,
  globalShippingFee: 0.0,
  freeShippingThreshold: 0.0,
  isFreeShippingThresholdEnabled: false,
  enableCod: true,
  enablePaypal: true,
  enableCybersource: false,
  siteName: ""
};

export const initSettingsCache = async () => {
  try {
    const settings = await prisma.siteSettings.findUnique({
      where: { id: "CURRENT_SITE_SETTINGS" }
    });
    
    const paymentSettings = await prisma.paymentSettings.findUnique({
      where: { id: "CURRENT_PAYMENT_SETTINGS" },
      select: {
        enableCod: true,
        enablePaypal: true,
        enableCybersource: true
      }
    });

    settingsCache = {
      maintenanceMode: settings?.maintenanceMode ?? false,
      maintenanceMessage: settings?.maintenanceMessage || settingsCache.maintenanceMessage,
      allowNewRegistrations: settings?.allowNewRegistrations ?? true,
      pauseOrders: settings?.pauseOrders ?? false,
      globalShippingFee: settings?.globalShippingFee ?? 0.0,
      freeShippingThreshold: settings?.freeShippingThreshold ?? 0.0,
      isFreeShippingThresholdEnabled: settings?.isFreeShippingThresholdEnabled ?? false,
      enableCod: paymentSettings ? Boolean(paymentSettings.enableCod) : (settings?.enableCod ?? true),
      enablePaypal: paymentSettings ? Boolean(paymentSettings.enablePaypal) : (settings?.enablePaypal ?? true),
      enableCybersource: paymentSettings ? Boolean(paymentSettings.enableCybersource) : false,
      siteName: settings?.siteName || "",
    };
  } catch (error) {
    console.error("Failed to init settings cache:", error);
  }
};

export const updateSettingsCache = (newSettings: Partial<typeof settingsCache>) => {
  settingsCache = { ...settingsCache, ...newSettings };
};

export const getSettingsCache = () => settingsCache;

export const getDynamicPlatformName = (fallback = "المنصة") => {
  return settingsCache.siteName?.trim() || fallback;
};
