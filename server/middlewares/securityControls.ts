import { Request, Response, NextFunction } from 'express';
import { getSettingsCache } from '../services/settingsCache.js';

// Global maintenance mode middleware
export const maintenanceModeMiddleware = (req: Request, res: Response, next: NextFunction) => {
    // We only intercept API calls
    if (!req.originalUrl.startsWith('/api')) {
        return next();
    }

    // Do not block admin routes so admin can turn it off
    if (req.originalUrl.startsWith('/api/admin')) {
        return next();
    }
    
    // Do not block login and user fetching routes (so admin can login/stay logged in)
    if (req.originalUrl.startsWith('/api/auth/login') || req.originalUrl.startsWith('/api/auth/me')) {
        return next();
    }

    const { maintenanceMode, maintenanceMessage } = getSettingsCache();
    
    if (maintenanceMode) {
        return res.status(503).json({
            error: "Service Unavailable",
            message: maintenanceMessage || "الموقع تحت الصيانة ونعود لكم قريباً",
            code: "MAINTENANCE_MODE"
        });
    }

    next();
};

export const registrationBlockerMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const { allowNewRegistrations } = getSettingsCache();
    if (!allowNewRegistrations) {
        return res.status(403).json({
            error: "Forbidden",
            message: "التسجيل متوقف حالياً من قبل الإدارة",
            code: "REGISTRATION_PAUSED"
        });
    }
    next();
};

export const orderFreezeMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const { pauseOrders } = getSettingsCache();
    if (pauseOrders) {
        return res.status(403).json({
            error: "Forbidden",
            message: "الطلبات متوقفة حالياً من قبل الإدارة",
            code: "ORDERS_PAUSED"
        });
    }
    next();
};
