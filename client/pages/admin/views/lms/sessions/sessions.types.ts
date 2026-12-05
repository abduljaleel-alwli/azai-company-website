export interface ActivePlaybackSession {
  id: string;
  type?: "PLAYBACK" | "WEB";
  userId: string;
  userEmail: string;
  userName: string;
  courseTitle: string;
  lessonTitle: string;
  lesson?: {
    title: string;
    module?: {
      course?: {
        title: string;
      };
    };
  };
  ipAddress: string;
  deviceFingerprint: string;
  userAgent: string;
  country: string;
  countryCode?: string;
  city: string;
  flag?: string;
  formattedLocation?: string;
  isLocal?: boolean;
  startedAt: string;
  createdAt?: string;
  lastHeartbeatAt: string;
  lastHeartbeat?: string;
  revoked: boolean;
  revokedReason?: string | null;
}

export interface DeviceLimitPolicy {
  id: string;
  role?: string;
  maxSimultaneousSessions?: number;
  maxConcurrentWebSessions?: number;
  maxConcurrentStreamSessions?: number;
  actionOnExceed: string;
  enforceDeviceFingerprint: boolean;
  strictIpShiftCheck?: boolean;
}

export interface SessionRevocationLog {
  id: string;
  sessionId: string;
  userId: string;
  userEmail: string;
  userName?: string;
  reason: string;
  revokedBy: string;
  ipAddress?: string;
  country?: string;
  city?: string;
  flag?: string;
  formattedLocation?: string;
  userAgent?: string;
  timestamp: string;
}

export interface IpShiftAlert {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  previousIp: string;
  newIp: string;
  previousCountry: string;
  newCountry: string;
  previousFlag?: string;
  newFlag?: string;
  previousCity?: string;
  newCity?: string;
  timeDifferenceSeconds: number;
  severity: "HIGH" | "CRITICAL" | "MEDIUM";
  dismissed: boolean;
  timestamp: string;
}

