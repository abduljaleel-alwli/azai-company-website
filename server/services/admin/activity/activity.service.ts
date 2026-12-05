import prisma from "../../../models/prisma.js";
import { lookupIpLocationAsync } from "../../../utils/geo.js";

export const getActivities = async (page: number, limit: number, search?: string, actionFilter?: string, startDate?: string, endDate?: string, userId?: string) => {
  const where: any = {};
  
  if (search) {
    where.OR = [
      { action: { contains: search } },
      { details: { contains: search } },
      { user: { name: { contains: search } } },
      { user: { email: { contains: search } } }
    ];
  }
  
  if (actionFilter) {
    where.action = actionFilter;
  }

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) where.createdAt.lte = new Date(endDate);
  }

  if (userId) {
    where.userId = userId;
  }

  const logs = await prisma.auditLog.findMany({
    where,
    select: {
      id: true,
      action: true,
      details: true,
      ipAddress: true,
      createdAt: true,
      user: {
        select: {
          name: true,
          email: true
        }
      }
    },
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
  });

  const total = await prisma.auditLog.count({ where });

  const formattedLogs = await Promise.all(
    logs.map(async (log) => {
      const geo = await lookupIpLocationAsync(log.ipAddress);
      return {
        id: log.id,
        action: log.action,
        details: log.details,
        user: log.user?.name || log.user?.email || 'Unknown',
        timestamp: log.createdAt,
        ip: log.ipAddress,
        country: geo.country,
        city: geo.city,
        flag: geo.flag,
        formattedLocation: geo.formattedLocation,
      };
    })
  );

  return {
    data: formattedLogs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
};

export const getActivityById = async (id: string) => {
  const log = await prisma.auditLog.findUnique({
    where: { id },
    select: {
      id: true,
      action: true,
      details: true,
      ipAddress: true,
      userAgent: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        }
      }
    }
  });

  if (!log) {
    return null;
  }

  const geo = await lookupIpLocationAsync(log.ipAddress);

  return {
    id: log.id,
    action: log.action,
    details: log.details,
    ip: log.ipAddress,
    country: geo.country,
    city: geo.city,
    flag: geo.flag,
    formattedLocation: geo.formattedLocation,
    userAgent: log.userAgent,
    timestamp: log.createdAt,
    user: log.user ? {
      name: log.user.name,
      email: log.user.email,
      role: log.user.role
    } : null
  };
};

