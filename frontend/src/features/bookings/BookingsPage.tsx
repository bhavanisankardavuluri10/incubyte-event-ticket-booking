import { useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { formatEventDate, formatMoney } from "../../lib/format";
import type { BookingCollection } from "../../types/api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../components/Feedback";

export function BookingsPage() {
  const [bookings, setBookings] = useState<BookingCollection["bookings"]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmBooking, setConfirmBooking] = useState<
    BookingCollection["bookings"][number] | null
  >(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadBookings() {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.get<BookingCollection>(
        "/bookings/me?page=1&limit=50&sortOrder=desc",
      );
      setBookings(response.bookings);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not load your bookings.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isCurrent = true;
    void api
      .get<BookingCollection>("/bookings/me?page=1&limit=50&sortOrder=desc")
      .then((response) => {
        if (isCurrent) setBookings(response.bookings);
      })
      .catch((caught: unknown) => {
        if (isCurrent) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Could not load your bookings.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  async function cancelBooking(bookingId: string) {
    setCancellingId(bookingId);
    setNotice(null);
    try {
      await api.post(`/bookings/${bookingId}/cancel`, {});
      setBookings((current) =>
        current.map((booking) =>
          booking.id === bookingId
            ? {
                ...booking,
                status: "cancelled",
                cancelledAt: new Date().toISOString(),
              }
            : booking,
        ),
      );
      setNotice(
        "Booking cancelled. Seats have been returned to event inventory.",
      );
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Cancellation could not be completed.",
      );
    } finally {
      setCancellingId(null);
      setConfirmBooking(null);
    }
  }

  const [now] = useState(() => Date.now());
  return (
    <section className="account-page">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your plans</p>
          <h1>My bookings</h1>
        </div>
        <span className="section-index">ACCOUNT / BOOKINGS</span>
      </div>
      {notice ? (
        <p className="feedback-success" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <ErrorState message={error} onRetry={() => void loadBookings()} />
      ) : null}
      {isLoading ? <LoadingState label="Loading your bookings" /> : null}
      {!isLoading && !error && bookings.length === 0 ? (
        <EmptyState
          title="Nothing booked yet"
          message="Your confirmed event plans will show up here."
        />
      ) : null}
      {!isLoading && bookings.length > 0 ? (
        <div className="booking-list">
          {bookings.map((booking) => {
            const eventHasStarted =
              !booking.event ||
              new Date(booking.event.startsAt).getTime() <= now;
            const canCancel =
              booking.status === "confirmed" && !eventHasStarted;
            return (
              <article className="booking-row" key={booking.id}>
                <div className="booking-date-block">
                  <span>
                    {booking.event
                      ? new Date(booking.event.startsAt).toLocaleDateString(
                          "en-IN",
                          {
                            day: "2-digit",
                            month: "short",
                            timeZone: "Asia/Kolkata",
                          },
                        )
                      : "EVENT"}
                  </span>
                  <small>{booking.event?.city ?? "Details unavailable"}</small>
                </div>
                <div className="booking-main">
                  <p className="eyebrow">
                    {booking.event?.category ?? "Booking"} · {booking.reference}
                  </p>
                  <h2>{booking.event?.name ?? "Event no longer available"}</h2>
                  <p>
                    {booking.event?.venue ?? ""}
                    {booking.event
                      ? ` · ${formatEventDate(booking.event.startsAt)}`
                      : ""}
                  </p>
                </div>
                <div className="booking-numbers">
                  <span>
                    {booking.quantity}{" "}
                    {booking.quantity === 1 ? "ticket" : "tickets"}
                  </span>
                  <strong>{formatMoney(booking.totalPriceMinor)}</strong>
                </div>
                <div className="booking-action">
                  <span className={`status-pill status-${booking.status}`}>
                    {booking.status}
                  </span>
                  {canCancel ? (
                    <button
                      className="text-button cancel-action"
                      disabled={cancellingId === booking.id}
                      onClick={() => setConfirmBooking(booking)}
                    >
                      Cancel booking
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
      {confirmBooking ? (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmBooking(null);
          }}
        >
          <section
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-title"
          >
            <p className="eyebrow">Please confirm</p>
            <h2 id="cancel-title">Cancel this booking?</h2>
            <p>
              {confirmBooking.event?.name ?? confirmBooking.reference} ·{" "}
              {confirmBooking.quantity}{" "}
              {confirmBooking.quantity === 1 ? "ticket" : "tickets"}
            </p>
            <div className="dialog-actions">
              <button
                className="button button-outline"
                onClick={() => setConfirmBooking(null)}
              >
                Keep booking
              </button>
              <button
                className="button button-danger"
                disabled={cancellingId === confirmBooking.id}
                onClick={() => void cancelBooking(confirmBooking.id)}
              >
                {cancellingId === confirmBooking.id
                  ? "Cancelling..."
                  : "Confirm cancellation"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}
