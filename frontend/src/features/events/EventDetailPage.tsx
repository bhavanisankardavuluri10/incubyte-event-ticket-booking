import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "../../components/Feedback";
import { useAuth } from "../auth/useAuth";
import { api, ApiError } from "../../lib/api";
import { formatEventDate, formatMoney } from "../../lib/format";
import type { Event } from "../../types/api";

export function EventDetailPage() {
  const { id = "" } = useParams();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [event, setEvent] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [bookingReference, setBookingReference] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    idempotencyKeyRef.current = null;
    void api
      .get<{ event: Event }>(`/events/${id}`)
      .then(({ event: result }) => {
        if (isCurrent) {
          setEvent(result);
          setLoadedEventId(id);
        }
      })
      .catch((caught: unknown) => {
        if (isCurrent) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Could not load this event.",
          );
          setLoadedEventId(id);
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [id]);

  function changeQuantity(nextQuantity: number) {
    const boundedQuantity = Math.max(
      1,
      Math.min(10, event?.seatsAvailable ?? 10, nextQuantity),
    );
    if (boundedQuantity !== quantity) {
      idempotencyKeyRef.current = null;
      setBookingReference(null);
      setNotice(null);
    }
    setQuantity(boundedQuantity);
  }

  async function submitBooking() {
    if (!event || !user || isSubmitting) return;
    setIsSubmitting(true);
    setBookingError(null);
    setBookingReference(null);
    const idempotencyKey = idempotencyKeyRef.current ?? crypto.randomUUID();
    idempotencyKeyRef.current = idempotencyKey;
    try {
      const response = await api.post<{ booking: { reference: string } }>(
        `/events/${event.id}/book`,
        { quantity },
        { "Idempotency-Key": idempotencyKey },
      );
      setBookingReference(response.booking.reference);
      setNotice("Booking confirmed. No payment was collected.");
      idempotencyKeyRef.current = null;
      const updated = await api
        .get<{ event: Event }>(`/events/${event.id}`)
        .catch(() => null);
      if (updated) setEvent(updated.event);
    } catch (caught) {
      setBookingError(
        caught instanceof ApiError
          ? caught.message
          : "Booking could not be completed. Try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading || loadedEventId !== id)
    return <LoadingState label="Loading event" />;
  if (error) return <ErrorState message={error} />;
  if (!event) return <ErrorState message="This event could not be found." />;

  const total = event.priceMinor * quantity;
  const isUnavailable =
    event.status !== "published" ||
    Boolean(event.deletedAt) ||
    new Date(event.startsAt) <= new Date() ||
    event.seatsAvailable < 1;
  const maxQuantity = Math.min(10, event.seatsAvailable);

  return (
    <article className="detail-page">
      <Link to="/" className="back-link">
        ← All events
      </Link>
      <div className="detail-layout">
        <section className="detail-main">
          <div className="detail-art" aria-hidden="true">
            <span>{event.category}</span>
            <strong>{event.name}</strong>
            <i>LIVE / {event.city.toUpperCase()}</i>
          </div>
          <div className="detail-intro">
            <p className="eyebrow">
              {event.code} · {event.category}
            </p>
            <h1>{event.name}</h1>
            <p className="detail-description">{event.description}</p>
          </div>
          <div className="detail-facts">
            <div>
              <span>WHEN</span>
              <strong>{formatEventDate(event.startsAt)}</strong>
            </div>
            <div>
              <span>WHERE</span>
              <strong>{event.venue}</strong>
              <small>{event.city}</small>
            </div>
            <div>
              <span>AVAILABILITY</span>
              <strong>{event.seatsAvailable} seats</strong>
            </div>
          </div>
        </section>
        <aside className="booking-panel" aria-label="Book tickets">
          <p className="eyebrow">Make it a date</p>
          <h2>Tickets</h2>
          <div className="ticket-price">
            <strong>{formatMoney(event.priceMinor)}</strong>
            <span>per ticket</span>
          </div>
          <label className="quantity-label" htmlFor="ticket-quantity">
            Ticket quantity
          </label>
          <div className="quantity-control">
            <button
              type="button"
              aria-label="Decrease ticket quantity"
              disabled={quantity <= 1}
              onClick={() => changeQuantity(quantity - 1)}
            >
              −
            </button>
            <input
              id="ticket-quantity"
              aria-label="Ticket quantity"
              type="number"
              min="1"
              max={maxQuantity || 1}
              value={quantity}
              onChange={(e) => changeQuantity(Number(e.target.value) || 1)}
            />
            <button
              type="button"
              aria-label="Increase ticket quantity"
              disabled={quantity >= maxQuantity}
              onClick={() => changeQuantity(quantity + 1)}
            >
              +
            </button>
          </div>
          <div className="booking-total">
            <span>Total</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          {!user && !isAuthLoading ? (
            <p className="inline-note">
              <Link to="/login">Sign in</Link> to reserve tickets.
            </p>
          ) : null}
          {bookingError ? (
            <p className="feedback-error inline-feedback" role="alert">
              {bookingError}
            </p>
          ) : null}
          {notice ? (
            <p className="feedback-success inline-feedback" role="status">
              {notice}
            </p>
          ) : null}
          {bookingReference ? (
            <p className="booking-reference">
              Reference <strong>{bookingReference}</strong>
            </p>
          ) : null}
          <button
            className="button button-accent button-wide"
            type="button"
            disabled={
              !user ||
              isAuthLoading ||
              isUnavailable ||
              isSubmitting ||
              quantity > event.seatsAvailable
            }
            onClick={() => void submitBooking()}
          >
            {isSubmitting
              ? "Reserving..."
              : isUnavailable
                ? "Unavailable"
                : bookingReference
                  ? "Book another"
                  : "Confirm booking"}
          </button>
          <p className="payment-note">
            Booking confirmation only. No payment is collected.
          </p>
        </aside>
      </div>
    </article>
  );
}
