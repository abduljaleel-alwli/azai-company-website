import { Router } from "express";
import { router as basicInfoRouter } from "./basic-info.routes.js";
import { router as appearanceRouter } from "./appearance.routes.js";
import { router as controlRouter } from "./control.routes.js";
import { router as integrationsRouter } from "./integrations.routes.js";
import { router as infrastructureRouter } from "./infrastructure.routes.js";
import { router as socialMediaRouter } from "./social-media.routes.js";
import { router as generalRouter } from "./general.routes.js";
import paymentRouter from "./payment.routes.js";
import { taxRouter } from "./tax.routes.js";

export const settingsRouter = Router();

settingsRouter.use("/", generalRouter);
settingsRouter.use("/basic-info", basicInfoRouter);
settingsRouter.use("/appearance", appearanceRouter);
settingsRouter.use("/control", controlRouter);
settingsRouter.use("/integrations", integrationsRouter);
settingsRouter.use("/infrastructure", infrastructureRouter);
settingsRouter.use("/social-media", socialMediaRouter);
settingsRouter.use("/payment", paymentRouter);
settingsRouter.use("/tax", taxRouter);

