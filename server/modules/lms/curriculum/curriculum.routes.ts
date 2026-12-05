import { Router } from "express";
import { CurriculumController } from "./curriculum.controller.js";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";
import certificateRoutes from "../certificates/certificate.routes.js";

export const curriculumSubRouter = Router();

// Certificate & Accreditation Routes
curriculumSubRouter.use("/certificates", certificateRoutes);

curriculumSubRouter.get("/courses", requirePermission("lms:courses:manage", "LMS"), CurriculumController.getCourses);
curriculumSubRouter.get("/courses/featured", requirePermission("lms:courses:manage", "LMS"), CurriculumController.getFeaturedCourses);
curriculumSubRouter.get("/courses/:slugOrId", requirePermission("lms:courses:manage", "LMS"), CurriculumController.getCourseDetails);

// Admin / Authorized Curriculum Routes
curriculumSubRouter.post("/courses", requirePermission("lms:courses:manage", "LMS"), CurriculumController.createCourse);
curriculumSubRouter.put("/courses/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.updateCourse);
curriculumSubRouter.delete("/courses/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.deleteCourse);
curriculumSubRouter.post("/courses/:id/duplicate", requirePermission("lms:courses:manage", "LMS"), CurriculumController.duplicateCourse);

curriculumSubRouter.post("/modules", requirePermission("lms:courses:manage", "LMS"), CurriculumController.createModule);
curriculumSubRouter.put("/modules/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.updateModule);
curriculumSubRouter.delete("/modules/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.deleteModule);
curriculumSubRouter.post("/modules/:id/duplicate", requirePermission("lms:courses:manage", "LMS"), CurriculumController.duplicateModule);

curriculumSubRouter.post("/lessons", requirePermission("lms:courses:manage", "LMS"), CurriculumController.createLesson);
curriculumSubRouter.put("/lessons/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.updateLesson);
curriculumSubRouter.delete("/lessons/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.deleteLesson);
curriculumSubRouter.post("/lessons/:id/duplicate", requirePermission("lms:courses:manage", "LMS"), CurriculumController.duplicateLesson);

// Tracks / Learning Paths Routes
curriculumSubRouter.get("/tracks", CurriculumController.getTracks);
curriculumSubRouter.post("/tracks", requirePermission("lms:courses:manage", "LMS"), CurriculumController.createTrack);
curriculumSubRouter.put("/tracks/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.updateTrack);
curriculumSubRouter.delete("/tracks/:id", requirePermission("lms:courses:manage", "LMS"), CurriculumController.deleteTrack);
curriculumSubRouter.post("/tracks/:id/courses", requirePermission("lms:courses:manage", "LMS"), CurriculumController.addCourseToTrack);
curriculumSubRouter.delete("/tracks/:id/courses/:courseId", requirePermission("lms:courses:manage", "LMS"), CurriculumController.removeCourseFromTrack);

