export interface PaginationMeta {
  total: number;
  totalPages: number;
  page: number;
  limit: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface EntitlementStats {
  total: number;
  active: number;
  grace: number;
  pending: number;
  expired: number;
  suspended: number;
  cancelled: number;
}

export interface EnrollmentsResponse {
  enrollments: CourseEnrollment[];
  pagination: PaginationMeta;
  stats: EntitlementStats;
}

export interface FetchEnrollmentsFilters {
  search?: string;
  status?: string;
  courseId?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}
export type SubscriptionStatus =
  | "ACTIVE"
  | "PENDING_PAYMENT"
  | "GRACE_PERIOD"
  | "EXPIRED"
  | "CANCELLED"
  | "SUSPENDED";

export interface CourseEnrollment {
  id: string;
  userId: string;
  courseId: string;
  status: SubscriptionStatus;
  enrolledAt: string;
  accessStartsAt?: string;
  expiresAt?: string | null;
  isLifetime?: boolean;
  daysRemaining?: number | null;
  user?: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  course?: {
    id: string;
    title: string;
    price?: number;
    accessDurationType?: string;
  };
}

export interface EntitlementAuditLog {
  id: string;
  userId: string;
  action: string;
  details: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface ManualGrantPayload {
  userId: string;
  courseId: string;
  durationType: "WEEK_1" | "MONTH_1" | "MONTH_3" | "MONTH_6" | "YEAR_1" | "LIFETIME" | "CUSTOM";
  expiresAt?: string;
  reason: string;
}

export interface UpdateStatusPayload {
  userId: string;
  courseId: string;
  status: SubscriptionStatus;
  reason: string;
}

export interface ExtendSubscriptionPayload {
  userId: string;
  courseId: string;
  days: number;
  reason: string;
}

