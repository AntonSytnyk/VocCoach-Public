import { Router, type NextFunction, type Request, type Response } from "express";
import { parseAttribution, trackProductEventSafe } from "./analytics.js";

function wrap(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

export const analyticsRouter = Router();

analyticsRouter.post(
  "/landing",
  wrap(async (req, res) => {
    const attribution = parseAttribution(req.body?.attribution ?? req.body);
    await trackProductEventSafe({
      name: "landing",
      props: attribution
        ? {
            utm_source: attribution.source,
            utm_medium: attribution.medium,
            utm_campaign: attribution.campaign,
          }
        : {},
    });
    res.status(204).end();
  }),
);
