import prisma from "../models/prisma.js";
import crypto from "crypto";

const BATCH_FLUSH_INTERVAL = 2 * 60 * 1000; // 2 minutes

interface AnalyticsEventData {
  sessionId: string;
  path: string;
  referer: string | null;
  deviceType: string | null;
  country: string | null;
  bot: boolean;
  createdAt: Date;
}

let eventsBuffer: AnalyticsEventData[] = [];

export const trackEvent = (req: any, forceBot = false) => {
  const userAgent = req.headers['user-agent'] || '';
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
  const path = req.body.path || req.query.path || '/';
  const referer = req.headers.referer || null;
  
  const botKeywords = ['bot', 'crawler', 'spider', 'ping', 'google', 'bing', 'yahoo', 'yandex', 'baidu'];
  const isBot = forceBot || botKeywords.some(bot => userAgent.toLowerCase().includes(bot));

  const dateStr = new Date().toISOString().split('T')[0]; // Daily session
  const sessionId = crypto.createHash('sha256').update(`${ip}-${userAgent}-${dateStr}`).digest('hex');

  let deviceType = 'desktop';
  const uaLower = userAgent.toLowerCase();
  if (uaLower.includes('mobile')) deviceType = 'mobile';
  else if (uaLower.includes('tablet')) deviceType = 'tablet';

  eventsBuffer.push({
    sessionId,
    path,
    referer,
    deviceType,
    country: (req.headers['cf-ipcountry'] as string) || null,
    bot: isBot,
    createdAt: new Date()
  });
};

const flushBuffer = async () => {
  if (eventsBuffer.length === 0) return;
  const batch = [...eventsBuffer];
  eventsBuffer = [];

  try {
    const validBatch = batch.filter(e => !e.bot);
    if (validBatch.length > 0) {
      await prisma.analyticsEvent.createMany({
        data: validBatch.map(e => ({
          sessionId: e.sessionId,
          path: e.path.substring(0, 255),
          referer: e.referer ? e.referer.substring(0, 255) : null,
          deviceType: e.deviceType,
          country: e.country,
        })),
      });
    }
  } catch (error) {
    console.error("Failed to flush analytics buffer", error);
    // Put them back if failed? Nah, better to lose them to avoid memory leaks
  }
};

setInterval(flushBuffer, BATCH_FLUSH_INTERVAL);

export function computeDateBoundaries(timeframe: string, customStart?: string, customEnd?: string) {
    const now = new Date();
    let startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    let endDate = new Date(now);
    let prevStartDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    let prevEndDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    if (timeframe === "custom" && customStart && customEnd) {
      const [sY, sM, sD] = customStart.split('-').map(Number);
      startDate = new Date(sY, sM - 1, sD, 0, 0, 0, 0);
      const [eY, eM, eD] = customEnd.split('-').map(Number);
      endDate = new Date(eY, eM - 1, eD, 23, 59, 59, 999);
      const dur = endDate.getTime() - startDate.getTime();
      prevEndDate = new Date(startDate.getTime() - 1);
      prevStartDate = new Date(prevEndDate.getTime() - dur);
    } else if (timeframe === "today") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      prevStartDate = new Date(startDate.getTime() - 24 * 60 * 60 * 1000);
      prevEndDate = new Date(startDate.getTime() - 1);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    } else if (timeframe === "this_week") {
      const diff = now.getDate() - now.getDay();
      startDate = new Date(now.getFullYear(), now.getMonth(), diff, 0, 0, 0, 0);
      prevStartDate = new Date(startDate.getTime() - 7 * 24 * 60 * 60 * 1000);
      prevEndDate = new Date(startDate.getTime() - 1);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    } else if (timeframe === "current_month") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      prevStartDate = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      prevEndDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    } else if (timeframe === "current_quarter") {
      startDate = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1, 0, 0, 0, 0);
      prevStartDate = new Date(startDate);
      prevStartDate.setMonth(prevStartDate.getMonth() - 3);
      prevEndDate = new Date(startDate.getTime() - 1);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    } else if (timeframe === "current_year") {
      startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      prevStartDate = new Date(now.getFullYear() - 1, 0, 1, 0, 0, 0, 0);
      prevEndDate = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    } else if (timeframe === "all") {
      startDate = new Date(now.getFullYear() - 5, 0, 1, 0, 0, 0, 0);
      prevStartDate = startDate;
      prevEndDate = startDate;
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    }
    return { startDate, endDate, prevStartDate, prevEndDate };
}

// Ensure cleanup on exit
process.on('SIGTERM', flushBuffer);
process.on('SIGINT', flushBuffer);
