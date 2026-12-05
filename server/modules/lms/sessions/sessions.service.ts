import { SessionsDAO } from "./sessions.dao.js";
import { EntitlementService } from "../../../services/lms/entitlementService.js";
import { ActiveSessionsQueryDTO } from "./sessions.dto.js";

export class SessionsService {
  public static async getActiveSessions(
    queryDTO?: ActiveSessionsQueryDTO,
    userScope?: { userId?: string; role?: string; allowedCountries?: string[] }
  ) {
    return SessionsDAO.getActiveSessions(queryDTO, userScope);
  }

  public static async revokeSession(
    sessionId: string,
    reason: string = "TERMINATED_BY_ADMIN",
    revokerContext?: { revokedBy?: string; ipAddress?: string; userAgent?: string }
  ) {
    try {
      return await SessionsDAO.revokePlaybackSession(sessionId, reason, revokerContext);
    } catch (e) {
      return await SessionsDAO.revokeWebSession(sessionId, reason, revokerContext);
    }
  }

  public static async revokeAllUserSessions(
    userId: string,
    reason: string = "ALL_SESSIONS_REVOKED_BY_ADMIN",
    revokerContext?: { revokedBy?: string; ipAddress?: string; userAgent?: string }
  ) {
    return SessionsDAO.revokeAllUserSessions(userId, reason, revokerContext);
  }

  public static async getDeviceLimits(queryDTO?: any, userScope?: { userId?: string; role?: string }) {
    return SessionsDAO.getDeviceLimits(queryDTO, userScope);
  }

  public static async updateDeviceLimits(data: any) {
    return SessionsDAO.updatePolicy(data);
  }

  public static async getRevocationHistory(queryDTO?: {
    page?: number;
    limit?: number;
    search?: string;
    filterType?: "ALL" | "SYSTEM" | "ADMIN" | "RECENT";
    startDate?: string;
    endDate?: string;
  }) {
    return SessionsDAO.getRevocationLogs(queryDTO);
  }

  public static async getIpShiftAlerts(
    queryDTO?: {
      page?: number;
      limit?: number;
      search?: string;
      severity?: string;
      startDate?: string;
      endDate?: string;
      userId?: string;
      country?: string;
    },
    userScope?: {
      userId?: string;
      allowedCountries?: string[];
    }
  ) {
    return SessionsDAO.getIpShiftAlerts(queryDTO, userScope);
  }

  public static async processHeartbeat(sessionToken: string, ipAddress: string, userAgent: string) {
    return EntitlementService.processHeartbeat(sessionToken, ipAddress, userAgent);
  }
}
