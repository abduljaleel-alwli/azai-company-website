export interface Lesson {
  id: string;
  title: string;
  description?: string | null;
  durationSeconds: number;
  sortOrder: number;
  isPreview: boolean;
  videoProvider: string;
  videoLibraryId?: string | null;
  videoId: string;
}

export interface Module {
  id: string;
  title: string;
  description?: string | null;
  sortOrder: number;
  lessons: Lesson[];
}

export interface EnrolledStudent {
  id: string;
  userId: string;
  courseId?: string;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED" | "SUSPENDED" | string;
  accessStartsAt?: string | Date;
  expiresAt?: string | Date | null;
  isLifetime?: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  student?: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
    phone?: string | null;
  } | null;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnail?: string | null;
  price: number;
  isPublished: boolean;
  isFeatured?: boolean;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  accessDurationType?: "MONTH_1" | "MONTH_6" | "YEAR_1" | "LIFETIME" | "CUSTOM";
  accessDurationDays?: number | null;
  instructor?: {
    id: string;
    name: string;
    avatar?: string | null;
  };
  isCertificateEnabled?: boolean;
  certificateTemplateId?: string | null;
  certificateTemplate?: CertificateTemplate | null;
  accreditationBadgeEnabled?: boolean;
  accreditationLogoUrl?: string | null;
  accreditationTitle?: string | null;
  completionCriteriaJson?: string | null;
  completionCriteria?: {
    require100PercentLessons?: boolean;
    requireSurveyCompletion?: boolean;
    minWatchTimePercent?: number;
  };
  studentsCount?: number;
  enrollments?: EnrolledStudent[];
  totalModulesCount?: number;
  totalLessonsCount?: number;
  modules?: Module[];
}

export interface TrackCourseItem {
  id: string;
  trackId?: string;
  courseId: string;
  sortOrder: number;
  course?: Course;
  title?: string;
  slug?: string;
  thumbnail?: string | null;
  level?: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  price?: number;
  isPublished?: boolean;
  lessonsCount?: number;
  durationSeconds?: number;
}

export interface LearningTrack {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  estimatedHours: number;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  coursesCount: number;
  totalLessonsCount?: number;
  totalDurationSeconds?: number;
  courses?: TrackCourseItem[];
  trackCourses?: TrackCourseItem[];
  isPublished: boolean;
  createdAt?: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  type: "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "CODE_SUBMISSION";
  options: string[];
  correctAnswer: string;
  points: number;
}

export interface Quiz {
  id: string;
  title: string;
  courseId: string;
  courseTitle?: string;
  passingScorePercent: number;
  timeLimitMinutes: number;
  questionCount: number;
  questions?: QuizQuestion[];
}

export interface CertificateTemplate {
  id: string;
  name: string;
  description?: string | null;
  bgImageUrl?: string | null;
  accentColor: string;
  secondaryColor?: string;
  fontFamily?: string;
  signatureName: string;
  signatureTitle: string;
  signatureImageUrl?: string | null;
  accreditationLogoUrl?: string | null;
  accreditationTitle?: string | null;
  isDefault: boolean;
  layoutConfigJson?: string | null;
  _count?: {
    issuedCertificates?: number;
    courses?: number;
  };
  createdAt?: string;
}

export interface IssuedCertificate {
  id: string;
  serialNumber: string;
  verificationHash: string;
  userId: string;
  courseId: string;
  templateId?: string | null;
  studentName: string;
  courseTitle: string;
  completionDate: string;
  gradeOrScore?: number;
  qrCodeDataUrl?: string;
  issuedBy: string;
  status: "VALID" | "REVOKED";
  revokedAt?: string | null;
  revokedReason?: string | null;
  template?: CertificateTemplate;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  course?: {
    id: string;
    title: string;
    slug: string;
  };
}
