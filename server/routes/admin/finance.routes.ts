import { Router } from "express";
import prisma from "../../models/prisma.js";
import { FinancialService } from "../../services/financialService.js";

export const router = Router();

router.get("/export", async (req, res, next) => {
  try {
    const timeframe = (req.query.timeframe as string) || "current_month";
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const gateway = req.query.gateway as string;
    const itemType = req.query.itemType as string;

    await FinancialService.streamCsvExport(res, {
      timeframe,
      startDate,
      endDate,
      gateway,
      itemType,
    });
  } catch (e) {
    console.error("Export finance error:", e);
    if (!res.headersSent) {
      res.status(500).json({ error: "Server error generating financial export" });
    }
  }
});

router.get("/overview", async (req, res, next) => {
  try {
    const timeframe = (req.query.timeframe as string) || "current_month";
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const gateway = req.query.gateway as string;
    const search = req.query.search as string;
    const itemType = req.query.itemType as string;

    const data = await FinancialService.getOverview({
      timeframe,
      startDate,
      endDate,
      gateway,
      search,
      itemType,
    });

    res.json(data);
  } catch (error) {
    console.error("Finance overview error", error);
    res.status(500).json({ error: "Server error analyzing financial metrics" });
  }
});

router.get("/invoice/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const invoice = await prisma.order.findUnique({
      where: { id },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        paymentGateway: true,
        transactionId: true,
        paymentReference: true,
        grandTotal: true,
        subtotal: true,
        totalCogs: true,
        historicalTax: true,
        historicalShippingFee: true,
        historicalTaxName: true,
        historicalTaxRate: true,
        historicalTaxNumber: true,
        discountAmount: true,
        couponCode: true,
        createdAt: true,
        city: true,
        address: true,
        phone: true,
        notes: true,
        guestEmail: true,
        guestName: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: {
          select: {
            id: true,
            itemType: true,
            quantity: true,
            historicalItemPrice: true,
            historicalTitle: true,
            isOffer: true,
            cogs: true,
            product: { select: { id: true, name: true, image: true, price: true, sku: true } },
            course: { select: { id: true, title: true, thumbnail: true, price: true, level: true } },
          },
        },
        history: {
          select: {
            id: true,
            oldStatus: true,
            newStatus: true,
            reason: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!invoice) {
      return res.status(404).json({ error: "Invoice not found" });
    }

    res.json({ data: invoice });
  } catch (error) {
    console.error("Invoice details error", error);
    res.status(500).json({ error: "Server error fetching invoice details" });
  }
});

router.get("/transactions", async (req, res, next) => {
  try {
    const timeframe = (req.query.timeframe as string) || "current_month";
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    const gateway = req.query.gateway as string;
    const paymentStatus = req.query.paymentStatus as string;
    const itemType = req.query.itemType as string;
    const search = req.query.search as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const result = await FinancialService.getTransactions({
      timeframe,
      startDate,
      endDate,
      gateway,
      paymentStatus,
      itemType,
      search,
      page,
      limit,
    });

    res.json(result);
  } catch (error) {
    console.error("Transactions error", error);
    res.status(500).json({ error: "Server error querying transaction ledger" });
  }
});
