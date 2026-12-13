export type UserRole = "user" | "admin" | "staff";

export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type EventStatus = "published" | "cancelled" | "draft";

export type Event = {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  venue: string;
  city: string;
  startsAt: string;
  endsAt: string | null;
  priceMinor: number;
  totalSeats: number;
  seatsAvailable: number;
  status: EventStatus;
  version: number;
  deletedAt: string | null;
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type EventCollection = {
  events: Event[];
  pagination: Pagination;
};

export type BookingStatus = "confirmed" | "cancelled";

export type Booking = {
  id: string;
  reference: string;
  eventId: string;
  quantity: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt?: string | null;
  event?: Pick<
    Event,
    "id" | "code" | "name" | "category" | "venue" | "city" | "startsAt"
  > | null;
};

export type BookingCollection = {
  bookings: Booking[];
  pagination: Pagination;
};
