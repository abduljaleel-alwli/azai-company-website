import prisma from "../../../models/prisma.js";
import { CurriculumDAO, FindCoursesOptions } from "./curriculum.dao.js";
import { CreateCourseDTO, CreateModuleDTO, CreateLessonDTO, CreateTrackDTO } from "./curriculum.dto.js";
import { CompletionService } from "../completion/completion.service.js";

export class CurriculumService {
  public static async getPublicCourses(options: FindCoursesOptions) {
    return CurriculumDAO.findAllCourses({
      ...options,
      isUserAdmin: false,
      statusFilter: "PUBLISHED",
    });
  }

  public static async getAdminCourses(options: FindCoursesOptions) {
    return CurriculumDAO.findAllCourses({
      ...options,
      isUserAdmin: true,
    });
  }

  public static async getCourses(
    paramsOrIsAdmin: boolean | FindCoursesOptions,
    userId?: string,
    search?: string
  ) {
    return CurriculumDAO.findAllCourses(paramsOrIsAdmin, userId, search);
  }

  public static async getPublicCourseDetails(slugOrId: string, userId?: string) {
    // Database-level query filtering by isPublished = true
    const course = await CurriculumDAO.findCourseBySlugOrId(slugOrId, { isPublicOnly: true });
    if (!course || !course.isPublished) return null;

    let isEnrolled = false;
    let enrollmentDetails: any = null;

    if (userId) {
      const enrollment = await prisma.courseEnrollment.findUnique({
        where: {
          userId_courseId: { userId, courseId: course.id },
        },
      });

      if (enrollment) {
        const now = new Date();
        if ((enrollment.status === "ACTIVE" || enrollment.status === "GRACE_PERIOD") && !enrollment.isLifetime && enrollment.expiresAt && enrollment.expiresAt <= now) {
          await prisma.courseEnrollment.update({
            where: { id: enrollment.id },
            data: { status: "EXPIRED" },
          });
          enrollment.status = "EXPIRED";
        }

        if (enrollment.status === "ACTIVE" || (enrollment.status === "GRACE_PERIOD" && (!enrollment.expiresAt || enrollment.expiresAt > now))) {
          isEnrolled = true;
        }

        const daysRemaining = enrollment.isLifetime
          ? null
          : enrollment.expiresAt
          ? Math.max(0, Math.ceil((new Date(enrollment.expiresAt).getTime() - now.getTime()) / (1000 * 3600 * 24)))
          : null;

        enrollmentDetails = {
          status: enrollment.status,
          accessStartsAt: enrollment.accessStartsAt,
          expiresAt: enrollment.expiresAt,
          isLifetime: enrollment.isLifetime,
          daysRemaining,
        };
      }
    }

    let rating = 0;
    let reviewsCount = 0;
    try {
      const revAgg = await prisma.courseSurveyResponse.aggregate({
        where: { courseId: course.id, isApproved: true, moderationStatus: "APPROVED" },
        _avg: { rating: true },
        _count: { id: true },
      });
      reviewsCount = revAgg._count.id || 0;
      rating = reviewsCount > 0 ? Number((revAgg._avg.rating || 5).toFixed(1)) : 0;
    } catch (e) {
      console.warn("Could not fetch survey rating aggregate for public course details:", e);
    }

    const sanitizedModules = course.modules.map((mod: any) => ({
      id: mod.id,
      courseId: mod.courseId,
      title: mod.title,
      description: mod.description,
      sortOrder: mod.sortOrder,
      lessons: mod.lessons.map((les: any) => {
        const isAccessible = isEnrolled || les.isPreview;
        return {
          id: les.id,
          moduleId: les.moduleId,
          title: les.title,
          description: les.description,
          durationSeconds: les.durationSeconds,
          sortOrder: les.sortOrder,
          isPreview: les.isPreview,
          isAccessible,
          isLocked: !isAccessible,
          videoProvider: isAccessible ? les.videoProvider : null,
          videoLibraryId: isAccessible ? les.videoLibraryId : null,
          videoId: isAccessible ? les.videoId : null,
        };
      }),
    }));

    const totalLessons = course.modules.reduce((sum: number, m: any) => sum + (m.lessons?.length || 0), 0);
    const totalDurationSeconds = course.modules.reduce((sum: number, m: any) => {
      return sum + (m.lessons || []).reduce((lSum: number, les: any) => lSum + (les.durationSeconds || 0), 0);
    }, 0);

    return {
      course: {
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        thumbnail: course.thumbnail,
        price: course.price,
        isPublished: true,
        isFeatured: Boolean((course as any).isFeatured),
        level: course.level,
        accessDurationType: course.accessDurationType,
        accessDurationDays: course.accessDurationDays,
        instructor: course.instructor,
        isCertificateEnabled: Boolean(course.isCertificateEnabled),
        certificateTemplateId: course.certificateTemplateId,
        certificateTemplate: course.certificateTemplate,
        accreditationBadgeEnabled: Boolean(course.accreditationBadgeEnabled),
        accreditationLogoUrl: course.accreditationLogoUrl,
        accreditationTitle: course.accreditationTitle,
        completionCriteriaJson: course.completionCriteriaJson,
        completionCriteria: CompletionService.parseCriteria(course.completionCriteriaJson),
        studentsCount: typeof course.studentsCount === "number" ? course.studentsCount : (course.enrollments?.length || 0),
        totalModulesCount: course.modules.length,
        totalLessonsCount: totalLessons,
        totalDurationSeconds,
        isEnrolled,
        enrollmentDetails,
        rating,
        reviewsCount,
        modules: sanitizedModules,
        createdAt: course.createdAt,
      },
    };
  }

  public static async getAdminCourseDetails(slugOrId: string, userId?: string) {
    const course = await CurriculumDAO.findCourseBySlugOrId(slugOrId, { isPublicOnly: false });
    if (!course) return null;

    let rating = 0;
    let reviewsCount = 0;
    try {
      const revAgg = await prisma.courseSurveyResponse.aggregate({
        where: { courseId: course.id, isApproved: true, moderationStatus: "APPROVED" },
        _avg: { rating: true },
        _count: { id: true },
      });
      reviewsCount = revAgg._count.id || 0;
      rating = reviewsCount > 0 ? Number((revAgg._avg.rating || 5).toFixed(1)) : 0;
    } catch (e) {
      console.warn("Could not fetch survey rating aggregate for admin course details:", e);
    }

    const sanitizedModules = course.modules.map((mod: any) => ({
      id: mod.id,
      courseId: mod.courseId,
      title: mod.title,
      description: mod.description,
      sortOrder: mod.sortOrder,
      lessons: mod.lessons.map((les: any) => ({
        id: les.id,
        moduleId: les.moduleId,
        title: les.title,
        description: les.description,
        durationSeconds: les.durationSeconds,
        sortOrder: les.sortOrder,
        isPreview: les.isPreview,
        isAccessible: true,
        videoProvider: les.videoProvider,
        videoLibraryId: les.videoLibraryId,
        videoId: les.videoId,
      })),
    }));

    const totalLessons = course.modules.reduce((sum: number, m: any) => sum + (m.lessons?.length || 0), 0);

    return {
      course: {
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        thumbnail: course.thumbnail,
        price: course.price,
        isPublished: course.isPublished,
        isFeatured: Boolean((course as any).isFeatured),
        level: course.level,
        accessDurationType: course.accessDurationType,
        accessDurationDays: course.accessDurationDays,
        instructor: course.instructor,
        isCertificateEnabled: Boolean(course.isCertificateEnabled),
        certificateTemplateId: course.certificateTemplateId,
        certificateTemplate: course.certificateTemplate,
        accreditationBadgeEnabled: Boolean(course.accreditationBadgeEnabled),
        accreditationLogoUrl: course.accreditationLogoUrl,
        accreditationTitle: course.accreditationTitle,
        completionCriteriaJson: course.completionCriteriaJson,
        completionCriteria: CompletionService.parseCriteria(course.completionCriteriaJson),
        studentsCount: typeof course.studentsCount === "number" ? course.studentsCount : (course.enrollments?.length || 0),
        enrollments: course.enrollments || [],
        totalModulesCount: course.modules.length,
        totalLessonsCount: totalLessons,
        rating,
        reviewsCount,
        modules: sanitizedModules,
        createdAt: course.createdAt,
      },
    };
  }

  public static async getCourseDetails(slugOrId: string, userId?: string, userRole?: string) {
    if (userRole === "SUPER_ADMIN" || userRole === "ADMIN") {
      return this.getAdminCourseDetails(slugOrId, userId);
    }
    return this.getPublicCourseDetails(slugOrId, userId);
  }

  public static async createCourse(instructorId: string, dto: CreateCourseDTO) {
    return CurriculumDAO.createCourse(instructorId, dto);
  }

  public static async updateCourse(id: string, dto: Partial<CreateCourseDTO>) {
    return CurriculumDAO.updateCourse(id, dto);
  }

  public static async deleteCourse(id: string) {
    return CurriculumDAO.deleteCourse(id);
  }

  public static async duplicateCourse(courseId: string, instructorId: string) {
    return CurriculumDAO.duplicateCourse(courseId, instructorId);
  }

  public static async createModule(dto: CreateModuleDTO) {
    return CurriculumDAO.createModule(dto);
  }

  public static async updateModule(id: string, dto: Partial<CreateModuleDTO>) {
    return CurriculumDAO.updateModule(id, dto);
  }

  public static async deleteModule(id: string) {
    return CurriculumDAO.deleteModule(id);
  }

  public static async duplicateModule(moduleId: string) {
    return CurriculumDAO.duplicateModule(moduleId);
  }

  public static async createLesson(dto: CreateLessonDTO) {
    return CurriculumDAO.createLesson(dto);
  }

  public static async updateLesson(id: string, dto: Partial<CreateLessonDTO>) {
    return CurriculumDAO.updateLesson(id, dto);
  }

  public static async deleteLesson(id: string) {
    return CurriculumDAO.deleteLesson(id);
  }

  public static async duplicateLesson(lessonId: string) {
    return CurriculumDAO.duplicateLesson(lessonId);
  }

  // --- TRACKS ---
  public static async getTracks() {
    return CurriculumDAO.findAllTracks();
  }

  public static async createTrack(dto: CreateTrackDTO) {
    return CurriculumDAO.createTrack(dto);
  }

  public static async updateTrack(id: string, dto: Partial<CreateTrackDTO>) {
    return CurriculumDAO.updateTrack(id, dto);
  }

  public static async deleteTrack(id: string) {
    return CurriculumDAO.deleteTrack(id);
  }

  public static async addCourseToTrack(trackId: string, courseId: string, sortOrder: number = 0) {
    return CurriculumDAO.addCourseToTrack(trackId, courseId, sortOrder);
  }

  public static async removeCourseFromTrack(trackId: string, courseId: string) {
    return CurriculumDAO.removeCourseFromTrack(trackId, courseId);
  }
}

