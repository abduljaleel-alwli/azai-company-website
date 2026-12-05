import { Router } from "express";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";
import { router as ordersRouter } from "../orders.routes.js";
import { router as productsRouter } from "../products.routes.js";
import { router as categoriesRouter } from "../categories.routes.js";
import { router as offersRouter } from "../offers.routes.js";
import { router as couponsRouter } from "../coupons.routes.js";
import { router as financeRouter } from "../finance.routes.js";

export const storeDomainRouter = Router();

// Domain 1: E-Commerce / Store Management Routes
storeDomainRouter.use("/orders", requirePermission("store:orders:manage", "STORE"), ordersRouter);
storeDomainRouter.use("/products", requirePermission("store:products:manage", "STORE"), productsRouter);
storeDomainRouter.use("/categories", requirePermission("store:categories:manage", "STORE"), categoriesRouter);
storeDomainRouter.use("/offers", requirePermission("store:offers:manage", "STORE"), offersRouter);
storeDomainRouter.use("/coupons", requirePermission("store:coupons:manage", "STORE"), couponsRouter);
storeDomainRouter.use("/finance", requirePermission("store:finance:read", "STORE"), financeRouter);

// Domain 1 Health Check
storeDomainRouter.get("/health", requirePermission("store:orders:manage", "STORE"), (req, res) => {
  res.json({
    status: "HEALTHY",
    domain: "E-Commerce / Store Management",
    timestamp: new Date().toISOString(),
  });
});
