import type { Request, Response } from 'express';
import { BadRequestError } from '../errors/httpError.js';
import { parseOrThrow } from '../middleware/validate.js';
import {
  scheduleExportBodySchema,
  schedulePortsQuerySchema,
  scheduleSearchBodySchema,
  trackingEventsBodySchema,
  trackingSearchBodySchema
} from '../schemas/wwaSchemas.js';
import { buildScheduleXlsx } from '../services/wwaScheduleXlsx.js';
import {
  getDestinations,
  getOrigins,
  searchSchedule,
  trackDetails,
  trackEvents,
  trackSearch
} from '../services/wwaService.js';

function text(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value).trim();
  }
  return '';
}

export class WwaController {
  public static async scheduleOrigins(req: Request, res: Response): Promise<void> {
    const query = parseOrThrow(schedulePortsQuerySchema, req.query);
    const { items, live } = await getOrigins(query.from, query.to);
    res.json({ origins: items, live });
  }

  public static async scheduleDestinations(req: Request, res: Response): Promise<void> {
    const query = parseOrThrow(schedulePortsQuerySchema, req.query);
    const { items, live } = await getDestinations(query.from, query.to, query.origin || 'DEHAM');
    res.json({ destinations: items, live });
  }

  public static async schedulePorts(req: Request, res: Response): Promise<void> {
    const query = parseOrThrow(schedulePortsQuerySchema, req.query);
    const [orig, dest] = await Promise.all([
      getOrigins(query.from, query.to),
      getDestinations(query.from, query.to, query.origin || 'DEHAM')
    ]);
    res.json({
      origins: orig.items,
      destinations: dest.items,
      liveOrigins: orig.live,
      liveDestinations: dest.live
    });
  }

  public static async scheduleSearch(req: Request, res: Response): Promise<void> {
    const body = parseOrThrow(scheduleSearchBodySchema, req.body ?? {});
    const data = await searchSchedule(body);
    res.json(data);
  }

  public static async scheduleExport(req: Request, res: Response): Promise<void> {
    const body = parseOrThrow(scheduleExportBodySchema, req.body ?? {});
    if (!body.rows.length) {
      throw new BadRequestError('No sailing rows to export.');
    }
    const buf = buildScheduleXlsx({
      originLabel: text(body.originLabel || body.origin),
      destinationLabel: text(body.destinationLabel || body.destination),
      fromDate: text(body.fromDate),
      toDate: text(body.toDate),
      rows: body.rows
    });
    const safeOrig = text(body.origin || 'origin').replace(/[^A-Z0-9_-]/gi, '');
    const safeDest = text(body.destination || 'dest').replace(/[^A-Z0-9_-]/gi, '');
    const filename = `Oceanair_Sailing_Schedule_${safeOrig}_${safeDest}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await Promise.resolve();
    res.send(buf);
  }

  public static async trackingSearch(req: Request, res: Response): Promise<void> {
    const body = parseOrThrow(trackingSearchBodySchema, req.body ?? {});
    const data = await trackSearch(body.SearchBy, body.Reference);
    res.json(data);
  }

  public static async trackingDetails(req: Request, res: Response): Promise<void> {
    const body = parseOrThrow(trackingSearchBodySchema, req.body ?? {});
    const data = await trackDetails(body.SearchBy, body.Reference);
    res.json(data);
  }

  public static async trackingEvents(req: Request, res: Response): Promise<void> {
    const body = parseOrThrow(trackingEventsBodySchema, req.body ?? {});
    const data = await trackEvents(body.ShipmentId, body.BookingNumber);
    res.json(data);
  }
}