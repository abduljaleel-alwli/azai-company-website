import crypto from "crypto";
import QRCode from "qrcode";
import prisma from "../../../models/prisma.js";
import { SECURITY_CONFIG } from "../../../config/security.config.js";
import {
  CreateCertificateTemplateDTO,
  UpdateCertificateTemplateDTO,
  IssueCertificateDTO,
  RevokeCertificateDTO,
} from "./certificate.dto.js";

const JWT_SECRET = SECURITY_CONFIG.JWT_SECRET || "default_jwt_secret_key_rasees";

export class CertificateService {
  // --- TEMPLATE MANAGEMENT ---

  public static async getTemplates(params?: {
    page?: number;
    limit?: number;
    search?: string;
    isDefault?: boolean;
    sortBy?: string;
    sortOrder?: string;
  }) {
    const page = Math.max(1, params?.page || 1);
    const limit = Math.min(100, Math.max(1, params?.limit || 10));
    const search = params?.search?.trim();
    const isDefault = params?.isDefault;
    const sortBy = params?.sortBy || "createdAt";
    const sortOrder = params?.sortOrder === "asc" ? "asc" : "desc";

    const where: any = {};

    if (search && search.length > 0) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { accreditationTitle: { contains: search } },
        { signatureName: { contains: search } },
        { signatureTitle: { contains: search } },
        { fontFamily: { contains: search } },
      ];
    }

    if (isDefault !== undefined) {
      where.isDefault = isDefault;
    }

    // Ensure at least one default template exists in DB
    const totalCount = await prisma.certificateTemplate.count();
    if (totalCount === 0) {
      const defaultTpl = await prisma.certificateTemplate.create({
        data: {
          name: "قالب الاعتماد الموحد (الافتراضي)",
          description: "القالب الرسمي الافتراضي للشهادات والاعتمادات الصادرة عن الأكاديمية",
          accentColor: "#10b981",
          secondaryColor: "#0f172a",
          fontFamily: "Tajawal",
          signatureName: "أ.د. عبدالله الشهري",
          signatureTitle: "مدير اعتماد المنصة",
          accreditationTitle: "جامعة / هيئة تقويم التعليم والتدريب",
          isDefault: true,
        },
      });
      return {
        templates: [{ ...defaultTpl, _count: { issuedCertificates: 0, courses: 0 } }],
        pagination: {
          totalItems: 1,
          totalPages: 1,
          currentPage: 1,
          limit,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
        stats: {
          totalCount: 1,
          defaultTemplateId: defaultTpl.id,
        },
      };
    }

    const totalItems = await prisma.certificateTemplate.count({ where });
    const totalPages = Math.ceil(totalItems / limit) || 1;
    const validPage = Math.max(1, Math.min(page, totalPages));
    const skip = (validPage - 1) * limit;

    const templates = await prisma.certificateTemplate.findMany({
      where,
      orderBy: { [sortBy]: sortOrder },
      skip,
      take: limit,
      select: {
        id: true,
        name: true,
        description: true,
        bgImageUrl: true,
        accentColor: true,
        secondaryColor: true,
        fontFamily: true,
        signatureName: true,
        signatureTitle: true,
        signatureImageUrl: true,
        accreditationLogoUrl: true,
        accreditationTitle: true,
        isDefault: true,
        createdAt: true,
        updatedAt: true,
        layoutConfigJson: true,
        _count: {
          select: { issuedCertificates: true, courses: true },
        },
      },
    });

    const defaultTpl = await prisma.certificateTemplate.findFirst({
      where: { isDefault: true },
      select: { id: true },
    });

    return {
      templates,
      pagination: {
        totalItems,
        totalPages,
        currentPage: validPage,
        limit,
        hasNextPage: validPage < totalPages,
        hasPrevPage: validPage > 1,
        nextPage: validPage < totalPages ? validPage + 1 : null,
        prevPage: validPage > 1 ? validPage - 1 : null,
      },
      stats: {
        totalCount: totalItems,
        defaultTemplateId: defaultTpl?.id || null,
      },
    };
  }

  public static async getTemplateById(id: string) {
    return prisma.certificateTemplate.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        bgImageUrl: true,
        accentColor: true,
        secondaryColor: true,
        fontFamily: true,
        signatureName: true,
        signatureTitle: true,
        signatureImageUrl: true,
        accreditationLogoUrl: true,
        accreditationTitle: true,
        isDefault: true,
        createdAt: true,
        updatedAt: true,
        layoutConfigJson: true,
        courses: { select: { id: true, title: true, slug: true } },
      },
    });
  }

  public static async createTemplate(data: CreateCertificateTemplateDTO) {
    if (data.isDefault) {
      // Unset previous defaults
      await prisma.certificateTemplate.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    return prisma.certificateTemplate.create({
      data: {
        name: data.name,
        description: data.description || null,
        bgImageUrl: data.bgImageUrl || null,
        accentColor: data.accentColor || "#10b981",
        secondaryColor: data.secondaryColor || "#0f172a",
        fontFamily: data.fontFamily || "Tajawal",
        signatureName: data.signatureName || "أ.د. عبدالله الشهري",
        signatureTitle: data.signatureTitle || "مدير اعتماد المنصة",
        signatureImageUrl: data.signatureImageUrl || null,
        accreditationLogoUrl: data.accreditationLogoUrl || null,
        accreditationTitle: data.accreditationTitle || "شهادة اعتماد رسمية صادرة من المنصة",
        isDefault: data.isDefault || false,
        layoutConfigJson: data.layoutConfigJson || null,
      },
    });
  }

  public static async updateTemplate(id: string, data: UpdateCertificateTemplateDTO) {
    if (data.isDefault) {
      await prisma.certificateTemplate.updateMany({
        where: { id: { not: id }, isDefault: true },
        data: { isDefault: false },
      });
    }

    return prisma.certificateTemplate.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.bgImageUrl !== undefined && { bgImageUrl: data.bgImageUrl }),
        ...(data.accentColor !== undefined && { accentColor: data.accentColor }),
        ...(data.secondaryColor !== undefined && { secondaryColor: data.secondaryColor }),
        ...(data.fontFamily !== undefined && { fontFamily: data.fontFamily }),
        ...(data.signatureName !== undefined && { signatureName: data.signatureName }),
        ...(data.signatureTitle !== undefined && { signatureTitle: data.signatureTitle }),
        ...(data.signatureImageUrl !== undefined && { signatureImageUrl: data.signatureImageUrl }),
        ...(data.accreditationLogoUrl !== undefined && { accreditationLogoUrl: data.accreditationLogoUrl }),
        ...(data.accreditationTitle !== undefined && { accreditationTitle: data.accreditationTitle }),
        ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
        ...(data.layoutConfigJson !== undefined && { layoutConfigJson: data.layoutConfigJson }),
      },
    });
  }

  public static async deleteTemplate(id: string, targetTemplateId?: string) {
    const template = await prisma.certificateTemplate.findUnique({
      where: { id },
      include: { _count: { select: { issuedCertificates: true, courses: true } } },
    });

    if (!template) {
      throw new Error("قالب الشهادة غير موجود");
    }

    // Find target template to reassign certificates and courses to
    let targetTemplate = null;
    if (targetTemplateId && targetTemplateId !== id) {
      targetTemplate = await prisma.certificateTemplate.findUnique({ where: { id: targetTemplateId } });
    }

    if (!targetTemplate) {
      targetTemplate = await prisma.certificateTemplate.findFirst({
        where: { id: { not: id }, isDefault: true },
      });
    }

    if (!targetTemplate) {
      targetTemplate = await prisma.certificateTemplate.findFirst({
        where: { id: { not: id } },
      });
    }

    if (template._count.issuedCertificates > 0 || template._count.courses > 0) {
      if (!targetTemplate) {
        throw new Error("لا يمكن حذف القالب الوحيد المتاح بالنظام والمرتبط بشهادات أو دورات معتمدة. يرجى إضافة قالب آخر أولاً.");
      }

      await prisma.issuedCertificate.updateMany({
        where: { templateId: id },
        data: { templateId: targetTemplate.id },
      });

      await prisma.course.updateMany({
        where: { certificateTemplateId: id },
        data: { certificateTemplateId: targetTemplate.id },
      });
    }

    if (template.isDefault && targetTemplate) {
      await prisma.certificateTemplate.update({
        where: { id: targetTemplate.id },
        data: { isDefault: true },
      });
    }

    return prisma.certificateTemplate.delete({ where: { id } });
  }

  // --- CRYPTOGRAPHIC & GENERATION HELPERS ---

  public static generateSerialNumber(): string {
    const year = new Date().getFullYear();
    const randomHex = crypto.randomBytes(4).toString("hex").toUpperCase();
    return `CERT-${year}-${randomHex}`;
  }

  public static generateVerificationHash(userId: string, courseId: string, serialNumber: string, timestamp: number): string {
    const payload = `${userId}:${courseId}:${serialNumber}:${timestamp}`;
    return crypto.createHmac("sha256", JWT_SECRET).update(payload).digest("hex");
  }

  public static async generateQrCodeDataUrl(verificationUrl: string): Promise<string> {
    try {
      return await QRCode.toDataURL(verificationUrl, {
        margin: 1,
        width: 220,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      });
    } catch (e) {
      console.error("Failed to generate QR code:", e);
      return "";
    }
  }

  // --- CERTIFICATE ISSUANCE ENGINE ---

  public static async issueCertificate(dto: IssueCertificateDTO, reqOrigin?: string) {
    // 1. Verify user & course exist
    const user = await prisma.user.findUnique({
      where: { id: dto.userId },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      throw new Error("المستخدم غير موجود بالمنصة");
    }

    const course = await prisma.course.findUnique({
      where: { id: dto.courseId },
      include: {
        certificateTemplate: true,
      },
    });

    if (!course) {
      throw new Error("الدورة التدريبية غير موجودة");
    }

    if (!course.isCertificateEnabled && dto.issuedBy !== "ADMIN_MANUAL") {
      throw new Error("إصدار الشهادات معطل لهذه الدورة التدريبية من قبل الإدارة");
    }

    // Check if certificate already issued for this user & course
    const existingCert = await prisma.issuedCertificate.findFirst({
      where: {
        userId: dto.userId,
        courseId: dto.courseId,
        status: "VALID",
      },
      include: { template: true },
    });

    // 2. Resolve template: explicitly specified template -> course bound template -> default template
    let template = null;
    if (dto.templateId && dto.templateId.trim().length > 0) {
      template = await prisma.certificateTemplate.findUnique({ where: { id: dto.templateId.trim() } });
    }
    if (!template && course.certificateTemplate) {
      template = course.certificateTemplate;
    }
    if (!template && course.certificateTemplateId) {
      template = await prisma.certificateTemplate.findUnique({ where: { id: course.certificateTemplateId } });
    }
    if (!template) {
      template = await prisma.certificateTemplate.findFirst({ where: { isDefault: true } });
    }
    if (!template) {
      // Create fallback default template if none
      template = await prisma.certificateTemplate.create({
        data: {
          name: "القالب الموحد العام",
          accentColor: "#10b981",
          secondaryColor: "#0f172a",
          fontFamily: "Tajawal",
          signatureName: "أ.د. عبدالله الشهري",
          signatureTitle: "مدير اعتماد المنصة",
          accreditationTitle: "جامعة / هيئة تقويم التعليم والتدريب",
          isDefault: true,
        },
      });
    }

    const studentName = (dto.studentName && dto.studentName.trim()) ? dto.studentName.trim() : user.name;
    const completionDate = dto.completionDate ? new Date(dto.completionDate) : new Date();

    if (existingCert) {
      // If certificate already exists, update its template and details
      const updated = await prisma.issuedCertificate.update({
        where: { id: existingCert.id },
        data: {
          templateId: template.id,
          studentName,
          completionDate,
          gradeOrScore: dto.gradeOrScore !== undefined && dto.gradeOrScore !== null ? dto.gradeOrScore : existingCert.gradeOrScore,
          issuedBy: dto.issuedBy || "ADMIN_MANUAL",
        },
        include: {
          template: true,
          course: { select: { id: true, title: true, slug: true, thumbnail: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      });
      return updated;
    }

    // 3. Generate Serials & Cryptographic Hash for new certificate
    const timestamp = Date.now();
    const serialNumber = this.generateSerialNumber();
    const verificationHash = this.generateVerificationHash(user.id, course.id, serialNumber, timestamp);

    const baseUrl = reqOrigin || process.env.APP_URL || "https://rasees-academy.com";
    const verificationUrl = `${baseUrl.replace(/\/$/, "")}/verify-certificate/${serialNumber}`;
    const qrCodeDataUrl = await this.generateQrCodeDataUrl(verificationUrl);

    // 4. Save to Database
    const issued = await prisma.issuedCertificate.create({
      data: {
        serialNumber,
        verificationHash,
        userId: user.id,
        courseId: course.id,
        templateId: template.id,
        studentName,
        courseTitle: course.title,
        completionDate,
        gradeOrScore: dto.gradeOrScore || 100,
        qrCodeDataUrl,
        issuedBy: dto.issuedBy || "ADMIN_MANUAL",
        status: "VALID",
      },
      include: {
        template: true,
        course: { select: { id: true, title: true, slug: true, thumbnail: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return issued;
  }

  // --- AUTOMATIC LMS TRIGGER ISSUANCE ---
  public static async autoIssueOnCourseCompletion(userId: string, courseId: string) {
    try {
      return await this.issueCertificate({
        userId,
        courseId,
        issuedBy: "SYSTEM_AUTO",
      });
    } catch (err) {
      console.error(`Auto certificate issuance failed for user ${userId}, course ${courseId}:`, err);
      return null;
    }
  }

  // --- REVOCATION ENGINE ---

  public static async revokeCertificate(issuedCertId: string, dto: RevokeCertificateDTO) {
    const cert = await prisma.issuedCertificate.findUnique({
      where: { id: issuedCertId },
    });

    if (!cert) {
      throw new Error("الشهادة غير موجودة");
    }

    return prisma.issuedCertificate.update({
      where: { id: issuedCertId },
      data: {
        status: "REVOKED",
        revokedAt: new Date(),
        revokedReason: dto.reason,
      },
    });
  }

  // --- PUBLIC VERIFICATION ENGINE (ZERO-TRUST) ---

  public static async verifyCertificate(identifier: string) {
    const trimmed = identifier.trim();

    const cert = await prisma.issuedCertificate.findFirst({
      where: {
        OR: [
          { serialNumber: trimmed },
          { verificationHash: trimmed },
          { id: trimmed },
        ],
      },
      include: {
        template: true,
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            instructor: { select: { name: true } },
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!cert) {
      return {
        isAuthentic: false,
        status: "NOT_FOUND",
        message: "لم يتم العثور على أي شهادة مسجلة بهذا الرقم المرجعي أو الكود التشفيري.",
      };
    }

    if (cert.status === "REVOKED") {
      return {
        isAuthentic: false,
        status: "REVOKED",
        message: "تم إلغاء واعتبار هذه الشهادة غير سارية من قبل إدارة الاعتماد بالمنصة.",
        revokedAt: cert.revokedAt,
        revokedReason: cert.revokedReason,
        certificate: {
          serialNumber: cert.serialNumber,
          studentName: cert.studentName,
          courseTitle: cert.courseTitle,
          completionDate: cert.completionDate,
        },
      };
    }

    // Fallback template if cert.template is null
    let templateObj = cert.template;
    if (!templateObj) {
      templateObj = await prisma.certificateTemplate.findFirst({ where: { isDefault: true } });
    }

    return {
      isAuthentic: true,
      status: "VALID",
      message: "الشهادة رسمية وموثقة بنجاح بالسجل الرقمي العام للمنصة.",
      certificate: {
        id: cert.id,
        serialNumber: cert.serialNumber,
        verificationHash: cert.verificationHash,
        studentName: cert.studentName,
        courseTitle: cert.courseTitle,
        completionDate: cert.completionDate,
        gradeOrScore: cert.gradeOrScore,
        qrCodeDataUrl: cert.qrCodeDataUrl,
        instructorName: cert.course.instructor?.name || "إدارة التدريب والاعتماد",
        template: templateObj,
        issuedBy: cert.issuedBy,
      },
    };
  }

  // --- LISTING & QUERIES ---

  public static async getIssuedCertificates(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    issuedBy?: string;
    userId?: string;
    courseId?: string;
    templateId?: string;
    sortBy?: string;
    sortOrder?: string;
  }) {
    const page = Math.max(1, params?.page || 1);
    const limit = Math.min(100, Math.max(1, params?.limit || 10));
    const search = params?.search?.trim();
    const status = params?.status;
    const issuedBy = params?.issuedBy;
    const userId = params?.userId;
    const courseId = params?.courseId;
    const templateId = params?.templateId;
    const sortBy = params?.sortBy || "createdAt";
    const sortOrder = params?.sortOrder === "asc" ? "asc" : "desc";

    const where: any = {};

    if (userId) where.userId = userId;
    if (courseId) where.courseId = courseId;
    if (templateId) where.templateId = templateId;

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (issuedBy && issuedBy !== "ALL") {
      where.issuedBy = issuedBy;
    }

    if (search && search.length > 0) {
      where.OR = [
        { serialNumber: { contains: search } },
        { studentName: { contains: search } },
        { courseTitle: { contains: search } },
        { verificationHash: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { email: { contains: search } } },
      ];
    }

    const [totalItems, validCount, revokedCount, autoCount, manualCount] = await Promise.all([
      prisma.issuedCertificate.count({ where }),
      prisma.issuedCertificate.count({ where: { ...where, status: "VALID" } }),
      prisma.issuedCertificate.count({ where: { ...where, status: "REVOKED" } }),
      prisma.issuedCertificate.count({ where: { ...where, issuedBy: "SYSTEM_AUTO" } }),
      prisma.issuedCertificate.count({ where: { ...where, issuedBy: "ADMIN_MANUAL" } }),
    ]);

    const totalPages = Math.ceil(totalItems / limit) || 1;
    const validPage = Math.max(1, Math.min(page, totalPages));
    const skip = (validPage - 1) * limit;

    const list = await prisma.issuedCertificate.findMany({
      where,
      orderBy: { [sortBy]: sortOrder },
      skip,
      take: limit,
      select: {
        id: true,
        serialNumber: true,
        studentName: true,
        courseTitle: true,
        verificationHash: true,
        qrCodeDataUrl: true,
        gradeOrScore: true,
        status: true,
        revokedAt: true,
        revokedReason: true,
        issuedBy: true,
        completionDate: true,
        createdAt: true,
        userId: true,
        courseId: true,
        templateId: true,
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true, slug: true, thumbnail: true } },
        template: {
          select: {
            id: true,
            name: true,
            accreditationTitle: true,
            signatureName: true,
            signatureTitle: true,
            isDefault: true,
            bgImageUrl: true,
            accentColor: true,
            secondaryColor: true,
            fontFamily: true,
          },
        },
      },
    });

    const defaultTpl = await prisma.certificateTemplate.findFirst({
      where: { isDefault: true },
      select: {
        id: true,
        name: true,
        accreditationTitle: true,
        signatureName: true,
        signatureTitle: true,
        isDefault: true,
        bgImageUrl: true,
        accentColor: true,
        secondaryColor: true,
        fontFamily: true,
      },
    });
    const formattedCertificates = list.map((c) => ({
      ...c,
      qrCodeUrl: c.qrCodeDataUrl,
      revocationReason: c.revokedReason,
      template: c.template || defaultTpl || undefined,
    }));

    return {
      certificates: formattedCertificates,
      pagination: {
        totalItems,
        totalPages,
        currentPage: validPage,
        limit,
        hasNextPage: validPage < totalPages,
        hasPrevPage: validPage > 1,
        nextPage: validPage < totalPages ? validPage + 1 : null,
        prevPage: validPage > 1 ? validPage - 1 : null,
      },
      stats: {
        totalItems,
        validCount,
        revokedCount,
        autoCount,
        manualCount,
      },
    };
  }

  public static async getStudentCertificates(userId: string) {
    const list = await prisma.issuedCertificate.findMany({
      where: {
        userId,
        status: "VALID",
      },
      orderBy: { completionDate: "desc" },
      select: {
        id: true,
        serialNumber: true,
        studentName: true,
        courseTitle: true,
        verificationHash: true,
        qrCodeDataUrl: true,
        gradeOrScore: true,
        status: true,
        issuedBy: true,
        completionDate: true,
        createdAt: true,
        userId: true,
        courseId: true,
        templateId: true,
        course: { select: { id: true, title: true, slug: true, thumbnail: true } },
        template: {
          select: {
            id: true,
            name: true,
            accreditationTitle: true,
            signatureName: true,
            signatureTitle: true,
            isDefault: true,
            bgImageUrl: true,
            accentColor: true,
            secondaryColor: true,
            fontFamily: true,
          },
        },
      },
    });

    const defaultTpl = await prisma.certificateTemplate.findFirst({
      where: { isDefault: true },
      select: {
        id: true,
        name: true,
        accreditationTitle: true,
        signatureName: true,
        signatureTitle: true,
        isDefault: true,
        bgImageUrl: true,
        accentColor: true,
        secondaryColor: true,
        fontFamily: true,
      },
    });
    return list.map((c) => ({
      ...c,
      qrCodeUrl: c.qrCodeDataUrl,
      template: c.template || defaultTpl || undefined,
    }));
  }
}
