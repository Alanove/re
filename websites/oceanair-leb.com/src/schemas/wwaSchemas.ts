import { z } from 'zod';
import { emptyAsUndefined, requiredTrimmed } from './formHelpers.js';

const isoDateQuery = z
  .string()
  .trim()
  .optional()
  .transform((value) => value ?? '')
  .refine((value) => value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value), { message: 'Use YYYY-MM-DD' });

export const schedulePortsQuerySchema = z.object({
  from: isoDateQuery,
  to: isoDateQuery,
  origin: z.string().trim().max(8).optional().transform((value) => value ?? '')
});

export const scheduleSearchBodySchema = z.object({
  cfsOrigin: requiredTrimmed(8, 'Origin').transform((value) => value.toUpperCase()),
  cfsDestination: requiredTrimmed(8, 'Destination').transform((value) => value.toUpperCase()),
  cutOffDateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Cut-off from date is required'),
  cutOffDateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Cut-off to date is required')
});

const scheduleRowSchema = z.object({
  routing: z.string().max(120).optional(),
  vesselVoyage: z.string().max(200).optional(),
  cutoff: z.string().max(80).optional(),
  etd: z.string().max(40).optional(),
  eta: z.string().max(40).optional(),
  portOfLoading: z.string().max(120).optional(),
  ttCutoffPod: z.union([z.string(), z.number()]).optional(),
  ttPolPod: z.union([z.string(), z.number()]).optional(),
  ttPolCfs: z.union([z.string(), z.number()]).optional(),
  ttCutoffCfs: z.union([z.string(), z.number()]).optional()
});

export const scheduleExportBodySchema = z.object({
  origin: z.string().max(80).optional(),
  destination: z.string().max(80).optional(),
  originLabel: z.string().max(160).optional(),
  destinationLabel: z.string().max(160).optional(),
  fromDate: z.string().max(20).optional(),
  toDate: z.string().max(20).optional(),
  rows: z.array(scheduleRowSchema).max(200)
});

const trackingSearchBy = z.enum([
  'WWAReferenceNumber',
  'BookingNumber',
  'LotNumber',
  'BillofLadingNumber',
  'ArrivalNoticeNumber',
  'ContainerNumber',
  'CustomerReferenceNumber'
]);

export const trackingSearchBodySchema = z.object({
  SearchBy: trackingSearchBy,
  Reference: requiredTrimmed(64, 'Reference')
});

export const trackingEventsBodySchema = z.object({
  ShipmentId: requiredTrimmed(64, 'Shipment ID'),
  BookingNumber: requiredTrimmed(64, 'Booking number')
});

export const trackingQuerySchema = z.object({
  searchBy: emptyAsUndefined(trackingSearchBy).optional(),
  reference: z.string().trim().max(64).optional()
});