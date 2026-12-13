import { z } from "zod";

export const createBookingBodySchema = z
  .object({
    quantity: z.number().int().safe().min(1).max(10),
  })
  .strict();

export const createBookingHeadersSchema = z.object({
  "idempotency-key": z.uuid().transform((value) => value.toLowerCase()),
});

export const bookingEventIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i)
  .transform((value) => value.toLowerCase());

export const bookingHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export type CreateBookingBody = z.infer<typeof createBookingBodySchema>;
export type BookingHistoryQuery = z.infer<typeof bookingHistoryQuerySchema>;
