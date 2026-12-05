import { Router } from "express";
import prisma from "../../models/prisma.js";
import { notifyDashboardClients } from "../admin.js";
import { validateRequest } from "../../middlewares/validate.js";
import { replyMessageSchema } from "../../../shared/validations.js";

export const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const { page = "1", limit = "20", filter = "ALL", search = "" } = req.query;
    
    const pageNumber = parseInt(page as string, 10) || 1;
    const limitNumber = parseInt(limit as string, 10) || 20;
    const skip = (pageNumber - 1) * limitNumber;

    const whereClause: any = {};
    
    if (filter === "UNREAD") {
      whereClause.isRead = false;
    } else if (filter === "READ") {
      whereClause.isRead = true;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search as string } },
        { email: { contains: search as string } },
        { subject: { contains: search as string } },
        { content: { contains: search as string } }
      ];
    }

    const [msgs, total] = await Promise.all([
      prisma.message.findMany({ 
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNumber,
        select: {
          id: true,
          name: true,
          email: true,
          subject: true,
          content: true,
          isRead: true,
          createdAt: true
        }
      }),
      prisma.message.count({ where: whereClause })
    ]);

    const totalUnread = await prisma.message.count({ where: { isRead: false } });
    const totalAll = await prisma.message.count();

    res.json({
      messages: msgs,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber)
      },
      stats: {
        totalAll,
        totalUnread
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/:id/reply", validateRequest(replyMessageSchema), async (req, res, next) => {
  try {
    const m = await prisma.message.update({ where: { id: req.params.id }, data: { replies: req.body.reply, isRead: true } });
    notifyDashboardClients();
    res.json(m);
  } catch(e) { next(e); }
});

router.put("/:id/read", async (req, res, next) => {
  try {
    const m = await prisma.message.update({ where: { id: req.params.id }, data: { isRead: true } });
    notifyDashboardClients();
    res.json(m);
  } catch(e) { next(e); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await prisma.message.delete({ where: { id: req.params.id } });
    notifyDashboardClients();
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});
