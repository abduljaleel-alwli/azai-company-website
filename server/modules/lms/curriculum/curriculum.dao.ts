import prisma from "../../../models/prisma.js";
import { CreateCourseDTO, CreateModuleDTO, CreateLessonDTO, CreateTrackDTO } from "./curriculum.dto.js";
import { CompletionService } from "../completion/completion.service.js";

export interface FindCoursesOptions {
  isUserAdmin?: boolean;
  userId?: string;
  search?: string;
  statusFilter?: string;
  levelFilter?: string;
  isFeatured?: boolean;
  enrollmentFilter?: string;
  certificateOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export class CurriculumDAO {
  public static async findAllCourses(
    isUserAdminOrOptions: boolean | FindCoursesOptions,
    userIdParam?: string,
    searchParam?: string
  ) {
    let opts: FindCoursesOptions;
    if (typeof isUserAdminOrOptions === "object" && isUserAdminOrOptions !== null) {
      opts = isUserAdminOrOptions;
    } else {
      opts = {
        isUserAdmin: Boolean(isUserAdminOrOptions),
        userId: userIdParam,
        search: searchParam,
      };
    }

    const {
      isUserAdmin = false,
      userId,
      search = "",
      statusFilter = "ALL",
      levelFilter = "ALL",
      enrollmentFilter = "ALL",
      certificateOnly = false,
      minPrice,
      maxPrice,
      page: rawPage = 1,
      limit: rawLimit = 10,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = opts;

    const whereConditions: any[] = [];

    if (!isUserAdmin) {
      whereConditions.push({ isPublished: true });
    } else {
      if (statusFilter === "PUBLISHED") {
        whereConditions.push({ isPublished: true });
      } else if (statusFilter === "DRAFT") {
        whereConditions.push({ isPublished: false });
      }
    }

    if (levelFilter && levelFilter !== "ALL") {
      whereConditions.push({ level: levelFilter });
    }

    if (opts.isFeatured !== undefined) {
      whereConditions.push({ isFeatured: opts.isFeatured });
    }

    if (certificateOnly) {
      whereConditions.push({ isCertificateEnabled: true });
    }

    if (minPrice !== undefined && !isNaN(minPrice)) {
      whereConditions.push({ price: { gte: minPrice } });
    }

    if (maxPrice !== undefined && !isNaN(maxPrice)) {
      whereConditions.push({ price: { lte: maxPrice } });
    }

    // Enrollment status server-side scoping
    if (enrollmentFilter === "ENROLLED") {
      if (userId) {
        whereConditions.push({
          enrollments: {
            some: {
              userId,
              status: "ACTIVE",
            },
          },
        });
      } else {
        whereConditions.push({ id: "NON_EXISTENT_GUEST_ENROLLMENT_SCOPING" });
      }
    } else if (enrollmentFilter === "NOT_ENROLLED" && userId) {
      whereConditions.push({
        enrollments: {
          none: {
            userId,
            status: "ACTIVE",
          },
        },
      });
    }

    if (search && search.trim()) {
      const q = search.trim();
      whereConditions.push({
        OR: [
          { title: { contains: q } },
          { slug: { contains: q } },
          { description: { contains: q } },
          { instructor: { name: { contains: q } } },
          { accreditationTitle: { contains: q } },
        ],
      });
    }

    const whereClause = whereConditions.length > 0 ? { AND: whereConditions } : {};

    const page = Math.max(1, Number(rawPage) || 1);
    const limit = Math.max(1, Math.min(100, Number(rawLimit) || 10));
    const skip = (page - 1) * limit;

    const sortDirection = sortOrder === "asc" ? "asc" : "desc";

    let orderByClause: any = { createdAt: sortDirection };
    if (sortBy === "POPULAR" || sortBy === "studentsCount") {
      orderByClause = { enrollments: { _count: sortDirection } };
    } else if (sortBy === "PRICE_LOW") {
      orderByClause = { price: "asc" };
    } else if (sortBy === "PRICE_HIGH") {
      orderByClause = { price: "desc" };
    } else if (sortBy === "title") {
      orderByClause = { title: sortDirection };
    } else if (sortBy === "price") {
      orderByClause = { price: sortDirection };
    } else if (sortBy === "updatedAt") {
      orderByClause = { updatedAt: sortDirection };
    } else {
      orderByClause = { createdAt: sortDirection };
    }

    const [totalFilteredItems, adminStatsCounts, courses, userEnrollments] = await Promise.all([
      prisma.course.count({ where: whereClause }),
      isUserAdmin
        ? Promise.all([
            prisma.course.count(),
            prisma.course.count({ where: { isPublished: true } }),
            prisma.course.count({ where: { isPublished: false } }),
          ])
        : Promise.resolve([0, 0, 0] as [number, number, number]),
      prisma.course.findMany({
        where: whereClause,
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          thumbnail: true,
          price: true,
          isPublished: true,
          isFeatured: true,
          level: true,
          accessDurationType: true,
          accessDurationDays: true,
          isCertificateEnabled: true,
          certificateTemplateId: true,
          accreditationBadgeEnabled: true,
          accreditationLogoUrl: true,
          accreditationTitle: true,
          completionCriteriaJson: true,
          createdAt: true,
          instructor: { select: { id: true, name: true, avatar: true } },
          certificateTemplate: { select: { id: true, name: true } },
          modules: {
            select: {
              id: true,
              lessons: { select: { id: true } },
            },
          },
          _count: { select: { enrollments: true } },
        },
        orderBy: orderByClause,
      }),
      userId
        ? prisma.courseEnrollment.findMany({
            where: { userId, status: "ACTIVE" },
            select: { courseId: true },
          })
        : Promise.resolve([]),
    ]);

    const totalAllCount = isUserAdmin ? adminStatsCounts[0] : totalFilteredItems;
    const publishedCount = isUserAdmin ? adminStatsCounts[1] : totalFilteredItems;
    const draftCount = isUserAdmin ? adminStatsCounts[2] : 0;

    const enrolledCourseIds = new Set<string>(userEnrollments.map((e: any) => e.courseId));

    const courseIds = courses.map((c: any) => c.id);
    let ratingMap: Record<string, { sum: number; count: number }> = {};
    if (courseIds.length > 0) {
      try {
        const reviews = await prisma.courseSurveyResponse.findMany({
          where: {
            courseId: { in: courseIds },
            isApproved: true,
            moderationStatus: "APPROVED",
          },
          select: {
            courseId: true,
            rating: true,
          },
        });

        for (const r of reviews) {
          if (!ratingMap[r.courseId]) {
            ratingMap[r.courseId] = { sum: 0, count: 0 };
          }
          ratingMap[r.courseId].sum += r.rating || 5;
          ratingMap[r.courseId].count += 1;
        }
      } catch (e) {
        console.warn("Could not query courseSurveyResponse for ratings:", e);
      }
    }

    const mappedCourses = courses.map((course: any) => {
      const totalLessons = course.modules.reduce((sum: number, m: any) => sum + m.lessons.length, 0);
      const completionCriteria = CompletionService.parseCriteria(course.completionCriteriaJson);

      const revInfo = ratingMap[course.id];
      const realCount = revInfo?.count || 0;
      const realAvg = realCount > 0 ? Number((revInfo.sum / realCount).toFixed(1)) : 0;

      return {
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        thumbnail: course.thumbnail,
        price: course.price,
        isPublished: course.isPublished,
        isFeatured: Boolean(course.isFeatured),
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
        completionCriteria,
        studentsCount: course._count.enrollments,
        totalModulesCount: course.modules.length,
        totalLessonsCount: totalLessons,
        isEnrolled: enrolledCourseIds.has(course.id),
        rating: realAvg,
        reviewsCount: realCount,
        createdAt: course.createdAt,
      };
    });

    const totalPages = Math.ceil(totalFilteredItems / limit) || 1;
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return {
      courses: mappedCourses,
      pagination: {
        totalItems: totalFilteredItems,
        totalPages,
        currentPage: page,
        limit,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? page + 1 : null,
        prevPage: hasPrevPage ? page - 1 : null,
      },
      stats: {
        totalCoursesCount: totalAllCount,
        publishedCoursesCount: publishedCount,
        draftCoursesCount: draftCount,
      },
    };
  }

  public static async findCourseBySlugOrId(slugOrId: string, options?: { isPublicOnly?: boolean }) {
    const whereConditions: any[] = [
      { OR: [{ id: slugOrId }, { slug: slugOrId }] }
    ];

    if (options?.isPublicOnly) {
      whereConditions.push({ isPublished: true });
    }

    const isPublic = Boolean(options?.isPublicOnly);

    const course = await prisma.course.findFirst({
      where: { AND: whereConditions },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        thumbnail: true,
        price: true,
        isPublished: true,
        isFeatured: true,
        level: true,
        accessDurationType: true,
        accessDurationDays: true,
        instructorId: true,
        isCertificateEnabled: true,
        certificateTemplateId: true,
        accreditationBadgeEnabled: true,
        accreditationLogoUrl: true,
        accreditationTitle: true,
        completionCriteriaJson: true,
        createdAt: true,
        updatedAt: true,
        instructor: { select: { id: true, name: true, avatar: true } },
        certificateTemplate: { select: { id: true, name: true } },
        _count: { select: { enrollments: true } },
        ...(isPublic
          ? {}
          : {
              enrollments: {
                orderBy: { createdAt: "desc" },
                select: {
                  id: true,
                  userId: true,
                  courseId: true,
                  status: true,
                  accessStartsAt: true,
                  expiresAt: true,
                  isLifetime: true,
                  createdAt: true,
                  updatedAt: true,
                  user: {
                    select: {
                      id: true,
                      name: true,
                      avatar: true,
                    },
                  },
                },
              },
            }),
        modules: {
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            courseId: true,
            title: true,
            description: true,
            sortOrder: true,
            createdAt: true,
            updatedAt: true,
            lessons: {
              orderBy: { sortOrder: "asc" },
              select: {
                id: true,
                moduleId: true,
                title: true,
                description: true,
                durationSeconds: true,
                sortOrder: true,
                isPreview: true,
                videoProvider: true,
                videoLibraryId: true,
                videoId: true,
                createdAt: true,
                updatedAt: true,
              },
            },
          },
        },
      },
    });

    if (!course) return null;

    const totalLessons = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
    const completionCriteria = CompletionService.parseCriteria(course.completionCriteriaJson);

    return {
      id: course.id,
      title: course.title,
      slug: course.slug,
      description: course.description,
      thumbnail: course.thumbnail,
      price: course.price,
      isPublished: Boolean(course.isPublished),
      isFeatured: Boolean(course.isFeatured),
      level: course.level,
      accessDurationType: course.accessDurationType,
      accessDurationDays: course.accessDurationDays,
      instructor: course.instructor ? {
        id: course.instructor.id,
        name: course.instructor.name,
        avatar: course.instructor.avatar,
      } : null,
      isCertificateEnabled: Boolean(course.isCertificateEnabled),
      certificateTemplateId: course.certificateTemplateId,
      certificateTemplate: course.certificateTemplate ? {
        id: course.certificateTemplate.id,
        name: course.certificateTemplate.name,
        title: course.certificateTemplate.name,
      } : null,
      accreditationBadgeEnabled: Boolean(course.accreditationBadgeEnabled),
      accreditationLogoUrl: course.accreditationLogoUrl,
      accreditationTitle: course.accreditationTitle,
      completionCriteriaJson: course.completionCriteriaJson,
      completionCriteria,
      studentsCount: course._count?.enrollments ?? (course.enrollments?.length || 0),
      enrollments: course.enrollments?.map((e: any) => ({
        id: e.id,
        userId: e.userId,
        courseId: e.courseId,
        status: e.status || "ACTIVE",
        accessStartsAt: e.accessStartsAt,
        expiresAt: e.expiresAt,
        isLifetime: Boolean(e.isLifetime),
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        student: e.user ? {
          id: e.user.id,
          name: e.user.name,
          email: e.user.email,
          avatar: e.user.avatar,
          phone: e.user.phone,
        } : null,
      })) || [],
      totalModulesCount: course.modules.length,
      totalLessonsCount: totalLessons,
      modules: course.modules,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt,
    };
  }

  public static async createCourse(instructorId: string, data: CreateCourseDTO) {
    let finalSlug = data.slug || `course-${Date.now().toString(36)}`;
    const existing = await prisma.course.findUnique({ where: { slug: finalSlug } });
    if (existing) {
      finalSlug = `${finalSlug}-${Date.now().toString(36)}`;
    }

    return prisma.course.create({
      data: {
        ...data,
        slug: finalSlug,
        instructorId,
        description: data.description || "",
        level: data.level || "BEGINNER",
        accessDurationType: data.accessDurationType || "LIFETIME",
      },
    });
  }

  public static async updateCourse(id: string, data: Partial<CreateCourseDTO>) {
    const updateData: any = { ...data };

    if (updateData.slug) {
      const existing = await prisma.course.findFirst({
        where: {
          slug: updateData.slug,
          id: { not: id },
        },
      });
      if (existing) {
        updateData.slug = `${updateData.slug}-${Date.now().toString(36)}`;
      }
    }

    return prisma.course.update({
      where: { id },
      data: updateData,
    });
  }

  public static async deleteCourse(id: string) {
    return prisma.course.delete({ where: { id } });
  }

  public static async duplicateCourse(courseId: string, instructorId: string) {
    const original = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          include: {
            lessons: true,
          },
        },
      },
    });

    if (!original) throw new Error("الدورة غير موجودة");

    const newSlug = `${original.slug}-copy-${Date.now().toString(36)}`;
    const newCourse = await prisma.course.create({
      data: {
        title: `${original.title} (نسخة)`,
        slug: newSlug,
        description: original.description,
        thumbnail: original.thumbnail,
        price: original.price,
        isPublished: false,
        level: original.level,
        accessDurationType: original.accessDurationType,
        accessDurationDays: original.accessDurationDays,
        instructorId,
      },
    });

    for (const mod of original.modules) {
      const newModule = await prisma.module.create({
        data: {
          courseId: newCourse.id,
          title: mod.title,
          description: mod.description,
          sortOrder: mod.sortOrder,
        },
      });

      for (const les of mod.lessons) {
        await prisma.lesson.create({
          data: {
            moduleId: newModule.id,
            title: les.title,
            description: les.description,
            durationSeconds: les.durationSeconds,
            sortOrder: les.sortOrder,
            isPreview: les.isPreview,
            videoProvider: les.videoProvider,
            videoLibraryId: les.videoLibraryId,
            videoId: les.videoId,
          },
        });
      }
    }

    return newCourse;
  }

  public static async createModule(data: CreateModuleDTO) {
    return prisma.module.create({ data });
  }

  public static async updateModule(id: string, data: Partial<CreateModuleDTO>) {
    return prisma.module.update({ where: { id }, data });
  }

  public static async deleteModule(id: string) {
    return prisma.module.delete({ where: { id } });
  }

  public static async duplicateModule(moduleId: string) {
    const original = await prisma.module.findUnique({
      where: { id: moduleId },
      include: { lessons: true },
    });

    if (!original) throw new Error("الوحدة غير موجودة");

    const newModule = await prisma.module.create({
      data: {
        courseId: original.courseId,
        title: `${original.title} (نسخة)`,
        description: original.description,
        sortOrder: original.sortOrder + 1,
      },
    });

    for (const les of original.lessons) {
      await prisma.lesson.create({
        data: {
          moduleId: newModule.id,
          title: les.title,
          description: les.description,
          durationSeconds: les.durationSeconds,
          sortOrder: les.sortOrder,
          isPreview: les.isPreview,
          videoProvider: les.videoProvider,
          videoLibraryId: les.videoLibraryId,
          videoId: les.videoId,
        },
      });
    }

    return prisma.module.findUnique({
      where: { id: newModule.id },
      include: { lessons: { orderBy: { sortOrder: "asc" } } },
    });
  }

  public static async createLesson(data: CreateLessonDTO) {
    return prisma.lesson.create({ data });
  }

  public static async updateLesson(id: string, data: Partial<CreateLessonDTO>) {
    return prisma.lesson.update({ where: { id }, data });
  }

  public static async deleteLesson(id: string) {
    return prisma.lesson.delete({ where: { id } });
  }

  public static async duplicateLesson(lessonId: string) {
    const original = await prisma.lesson.findUnique({
      where: { id: lessonId },
    });

    if (!original) throw new Error("الدرس غير موجود");

    return prisma.lesson.create({
      data: {
        moduleId: original.moduleId,
        title: `${original.title} (نسخة)`,
        description: original.description,
        durationSeconds: original.durationSeconds,
        sortOrder: original.sortOrder + 1,
        isPreview: original.isPreview,
        videoProvider: original.videoProvider,
        videoLibraryId: original.videoLibraryId,
        videoId: original.videoId,
      },
    });
  }

  // --- LEARNING TRACKS ---
  public static async findAllTracks() {
    const tracks = await prisma.learningTrack.findMany({
      include: {
        courses: {
          orderBy: { sortOrder: "asc" },
          include: {
            course: {
              select: {
                id: true,
                title: true,
                slug: true,
                thumbnail: true,
                level: true,
                price: true,
                isPublished: true,
                modules: {
                  select: {
                    id: true,
                    lessons: { select: { id: true, durationSeconds: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return tracks.map((t: any) => {
      let totalLessons = 0;
      let totalSeconds = 0;

      const mappedCourses = t.courses.map((tc: any) => {
        const c = tc.course;
        const cLessons = c.modules.reduce((sum: number, m: any) => sum + m.lessons.length, 0);
        const cSecs = c.modules.reduce(
          (sum: number, m: any) => sum + m.lessons.reduce((lSum: number, l: any) => lSum + l.durationSeconds, 0),
          0
        );
        totalLessons += cLessons;
        totalSeconds += cSecs;

        return {
          id: c.id,
          title: c.title,
          slug: c.slug,
          thumbnail: c.thumbnail,
          level: c.level,
          price: c.price,
          isPublished: c.isPublished,
          sortOrder: tc.sortOrder,
          lessonsCount: cLessons,
          durationSeconds: cSecs,
        };
      });

      return {
        id: t.id,
        title: t.title,
        slug: t.slug,
        description: t.description,
        estimatedHours: t.estimatedHours,
        level: t.level,
        isPublished: t.isPublished,
        coursesCount: t.courses.length,
        totalLessonsCount: totalLessons,
        totalDurationSeconds: totalSeconds,
        courses: mappedCourses,
        createdAt: t.createdAt,
      };
    });
  }

  public static async findTrackById(id: string) {
    const t = await prisma.learningTrack.findUnique({
      where: { id },
      include: {
        courses: {
          orderBy: { sortOrder: "asc" },
          include: {
            course: true,
          },
        },
      },
    });
    return t;
  }

  public static async createTrack(data: CreateTrackDTO) {
    return prisma.learningTrack.create({ data });
  }

  public static async updateTrack(id: string, data: Partial<CreateTrackDTO>) {
    return prisma.learningTrack.update({ where: { id }, data });
  }

  public static async deleteTrack(id: string) {
    return prisma.learningTrack.delete({ where: { id } });
  }

  public static async addCourseToTrack(trackId: string, courseId: string, sortOrder: number = 0) {
    return prisma.learningTrackCourse.create({
      data: {
        trackId,
        courseId,
        sortOrder,
      },
    });
  }

  public static async removeCourseFromTrack(trackId: string, courseId: string) {
    return prisma.learningTrackCourse.delete({
      where: {
        trackId_courseId: {
          trackId,
          courseId,
        },
      },
    });
  }
}

