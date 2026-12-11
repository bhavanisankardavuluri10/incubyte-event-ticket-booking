import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../../lib/api";
import { formatEventDate, formatMoney } from "../../lib/format";
import type { Event, EventCollection, EventStatus } from "../../types/api";
import { ErrorState, LoadingState } from "../../components/Feedback";

type EventForm = {
  code: string;
  name: string;
  description: string;
  category: string;
  venue: string;
  city: string;
  startsAt: string;
  endsAt: string;
  priceMinor: string;
  totalSeats: string;
  status: EventStatus;
};

const emptyForm: EventForm = {
  code: "",
  name: "",
  description: "",
  category: "",
  venue: "",
  city: "",
  startsAt: "",
  endsAt: "",
  priceMinor: "",
  totalSeats: "",
  status: "published",
};

function toLocalInput(dateString: string): string {
  const date = new Date(dateString);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function AdminEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [editing, setEditing] = useState<Event | null>(null);
  const [addSeats, setAddSeats] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadEvents() {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.get<EventCollection>(
        "/events/admin?page=1&limit=50&sortBy=startsAt&sortOrder=asc",
      );
      setEvents(response.events);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not load events.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isCurrent = true;
    void api
      .get<EventCollection>(
        "/events/admin?page=1&limit=50&sortBy=startsAt&sortOrder=asc",
      )
      .then((response) => {
        if (isCurrent) setEvents(response.events);
      })
      .catch((caught: unknown) => {
        if (isCurrent) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Could not load events.",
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

  function setField<K extends keyof EventForm>(field: K, value: EventForm[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function beginEdit(event: Event) {
    setEditing(event);
    setForm({
      code: event.code,
      name: event.name,
      description: event.description,
      category: event.category,
      venue: event.venue,
      city: event.city,
      startsAt: toLocalInput(event.startsAt),
      endsAt: event.endsAt ? toLocalInput(event.endsAt) : "",
      priceMinor: String(event.priceMinor),
      totalSeats: String(event.totalSeats),
      status: event.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditing(null);
    setForm(emptyForm);
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setIsSaving(true);
    const payload = {
      code: form.code,
      name: form.name,
      description: form.description,
      category: form.category,
      venue: form.venue,
      city: form.city,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      priceMinor: Number(form.priceMinor),
      totalSeats: Number(form.totalSeats),
      status: form.status,
    };
    try {
      if (editing) {
        await api.put(`/events/${editing.id}`, {
          ...payload,
          version: editing.version,
        });
        setNotice("Event updated.");
      } else {
        await api.post("/events", payload);
        setNotice("Event created.");
      }
      resetForm();
      await loadEvents();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Event could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function submitAddedSeats(eventId: string) {
    const seats = Number(addSeats[eventId]);
    if (!Number.isInteger(seats) || seats < 1) return;
    setError(null);
    try {
      await api.post(`/events/${eventId}/add-seats`, { seats });
      setNotice(`${seats} seats added.`);
      setAddSeats((current) => ({ ...current, [eventId]: "" }));
      await loadEvents();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Seats could not be added.",
      );
    }
  }

  async function deleteEvent() {
    if (!deleteTarget) return;
    setError(null);
    try {
      await api.delete(`/events/${deleteTarget.id}`);
      setNotice(`${deleteTarget.name} was removed from public listings.`);
      setDeleteTarget(null);
      await loadEvents();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Event could not be removed.",
      );
    }
  }

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Operations / events</p>
          <h1>Manage events</h1>
        </div>
        <span className="section-index">ADMIN / INVENTORY</span>
      </div>
      {notice ? (
        <p className="feedback-success" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <ErrorState message={error} onRetry={() => void loadEvents()} />
      ) : null}

      <section
        className="admin-form-section"
        aria-labelledby="event-form-title"
      >
        <div className="admin-section-title">
          <div>
            <p className="eyebrow">
              {editing ? "Update event" : "New listing"}
            </p>
            <h2 id="event-form-title">
              {editing ? "Edit event" : "Create event"}
            </h2>
          </div>
          {editing ? (
            <button className="text-button" type="button" onClick={resetForm}>
              Discard changes
            </button>
          ) : null}
        </div>
        <form
          className="admin-event-form"
          onSubmit={(event) => void saveEvent(event)}
        >
          <label>
            Event code
            <input
              required
              minLength={2}
              maxLength={32}
              pattern="[A-Za-z0-9][A-Za-z0-9-]*"
              value={form.code}
              onChange={(e) => setField("code", e.target.value)}
            />
          </label>
          <label>
            Event name
            <input
              required
              minLength={2}
              maxLength={160}
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
            />
          </label>
          <label>
            Category
            <input
              required
              minLength={2}
              maxLength={80}
              value={form.category}
              onChange={(e) => setField("category", e.target.value)}
            />
          </label>
          <label>
            Venue
            <input
              required
              minLength={2}
              maxLength={160}
              value={form.venue}
              onChange={(e) => setField("venue", e.target.value)}
            />
          </label>
          <label>
            City
            <input
              required
              minLength={2}
              maxLength={100}
              value={form.city}
              onChange={(e) => setField("city", e.target.value)}
            />
          </label>
          <label>
            Starts at
            <input
              type="datetime-local"
              required
              value={form.startsAt}
              onChange={(e) => setField("startsAt", e.target.value)}
            />
          </label>
          <label>
            Ends at
            <input
              type="datetime-local"
              value={form.endsAt}
              onChange={(e) => setField("endsAt", e.target.value)}
            />
          </label>
          <label>
            Price (paise)
            <input
              type="number"
              min="0"
              step="1"
              required
              value={form.priceMinor}
              onChange={(e) => setField("priceMinor", e.target.value)}
            />
          </label>
          <label>
            Total seats
            <input
              type="number"
              min="1"
              max="1000000"
              step="1"
              required
              value={form.totalSeats}
              onChange={(e) => setField("totalSeats", e.target.value)}
            />
          </label>
          <label>
            Status
            <select
              value={form.status}
              onChange={(e) =>
                setField("status", e.target.value as EventStatus)
              }
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label className="admin-description">
            Description
            <textarea
              required
              minLength={1}
              maxLength={4000}
              rows={3}
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
            />
          </label>
          <div className="admin-form-actions">
            <button className="button button-accent" disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : editing
                  ? "Save changes"
                  : "Create event"}
            </button>
          </div>
        </form>
      </section>

      <section
        className="admin-events-section"
        aria-labelledby="inventory-title"
      >
        <div className="admin-section-title">
          <div>
            <p className="eyebrow">Live inventory</p>
            <h2 id="inventory-title">Published events</h2>
          </div>
          <span className="section-index">{events.length} RECORDS</span>
        </div>
        {isLoading ? <LoadingState label="Loading events" /> : null}
        {!isLoading && events.length === 0 && !error ? (
          <p className="form-hint">
            No published events are currently available to manage.
          </p>
        ) : null}
        <div className="admin-event-list">
          {events.map((event) => (
            <article className="admin-event-row" key={event.id}>
              <div className="admin-event-name">
                <span className="eyebrow">
                  {event.code} · {event.category}
                </span>
                <h3>{event.name}</h3>
                <p>
                  {event.venue}, {event.city} ·{" "}
                  {formatEventDate(event.startsAt)}
                </p>
              </div>
              <div className="admin-inventory">
                <span>AVAILABLE</span>
                <strong>
                  {event.seatsAvailable} <small>/ {event.totalSeats}</small>
                </strong>
                <span>{formatMoney(event.priceMinor)}</span>
              </div>
              <div className="admin-row-actions">
                <button
                  className="text-button"
                  onClick={() => beginEdit(event)}
                >
                  Edit
                </button>
                <button
                  className="text-button text-danger"
                  onClick={() => setDeleteTarget(event)}
                >
                  Remove
                </button>
              </div>
              <div className="add-seats-control">
                <label htmlFor={`seats-${event.id}`}>Add seats</label>
                <input
                  id={`seats-${event.id}`}
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  value={addSeats[event.id] ?? ""}
                  onChange={(e) =>
                    setAddSeats((current) => ({
                      ...current,
                      [event.id]: e.target.value,
                    }))
                  }
                />
                <button
                  className="button button-outline"
                  disabled={
                    !addSeats[event.id] || Number(addSeats[event.id]) < 1
                  }
                  onClick={() => void submitAddedSeats(event.id)}
                >
                  Add
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {deleteTarget ? (
        <div className="dialog-backdrop">
          <section
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-event-title"
          >
            <p className="eyebrow">Soft delete</p>
            <h2 id="delete-event-title">Remove {deleteTarget.name}?</h2>
            <p>The event will no longer appear in public listings.</p>
            <div className="dialog-actions">
              <button
                className="button button-outline"
                onClick={() => setDeleteTarget(null)}
              >
                Keep event
              </button>
              <button
                className="button button-danger"
                onClick={() => void deleteEvent()}
              >
                Confirm removal
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}
