import { z } from "zod";

const eventCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2)
  .max(32)
  .regex(/^[A-Z0-9][A-Z0-9-]*$/);

const eventFields = {
  code: eventCodeSchema,
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(1).max(4000),
  category: z.string().trim().min(2).max(80),
  venue: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(100),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().nullable().optional(),
  priceMinor: z.number().int().safe().nonnegative(),
  totalSeats: z.number().int().safe().min(1).max(1_000_000),
};

function validateEventDates(
  value: { startsAt: Date; endsAt?: Date | null | undefined },
  context: z.RefinementCtx,
): void {
  if (value.endsAt && value.endsAt <= value.startsAt) {
    context.addIssue({
      code: "custom",
      path: ["endsAt"],
      message: "Event end time must be after its start time.",
    });
  }
}

export const createEventSchema = z
  .object({
    ...eventFields,
    status: z.enum(["published", "cancelled", "draft"]).default("published"),
  })
  .strict()
  .superRefine(validateEventDates);

export const updateEventSchema = z
  .object({
    code: eventFields.code.optional(),
    name: eventFields.name.optional(),
    description: eventFields.description.optional(),
    category: eventFields.category.optional(),
    venue: eventFields.venue.optional(),
    city: eventFields.city.optional(),
    startsAt: eventFields.startsAt.optional(),
    endsAt: eventFields.endsAt,
    priceMinor: eventFields.priceMinor.optional(),
    totalSeats: eventFields.totalSeats.optional(),
    status: z.enum(["published", "cancelled", "draft"]).optional(),
    version: z.number().int().safe().nonnegative(),
  })
  .strict()
  .superRefine((value, context) => {
    const hasEditableField =
      value.code !== undefined ||
      value.name !== undefined ||
      value.description !== undefined ||
      value.category !== undefined ||
      value.venue !== undefined ||
      value.city !== undefined ||
      value.startsAt !== undefined ||
      value.endsAt !== undefined ||
      value.priceMinor !== undefined ||
      value.totalSeats !== undefined ||
      value.status !== undefined;
    if (!hasEditableField) {
      context.addIssue({
        code: "custom",
        message: "At least one editable event field is required.",
      });
    }

    if (value.startsAt) {
      validateEventDates(
        { startsAt: value.startsAt, endsAt: value.endsAt },
        context,
      );
    } else if (value.endsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "startsAt is required when changing endsAt.",
      });
    }
  });

const paginationFields = {
  page: z.coerce.number().int().min(1).max(1_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  sortBy: z
    .enum(["startsAt", "name", "priceMinor", "createdAt"])
    .default("startsAt"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
};

export const listEventsQuerySchema = z.object(paginationFields).strict();

export const searchEventsQuerySchema = z
  .object({
    ...paginationFields,
    q: z.string().trim().min(1).max(100).optional(),
    category: z.string().trim().min(1).max(80).optional(),
    city: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const eventIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

export const addSeatsSchema = z
  .object({ seats: z.number().int().safe().min(1).max(1_000_000) })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
