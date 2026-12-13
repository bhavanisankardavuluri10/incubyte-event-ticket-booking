import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../../lib/api";
import { formatEventDate, formatMoney } from "../../lib/format";
import type { Event, EventCollection } from "../../types/api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../components/Feedback";

export function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadEvents(
    searchQuery = query,
    searchCategory = category,
    searchCity = city,
  ) {
    setIsLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: "1",
      limit: "20",
      sortBy: "startsAt",
      sortOrder: "asc",
    });
    if (searchQuery || searchCategory || searchCity) {
      if (searchQuery) params.set("q", searchQuery);
      if (searchCategory) params.set("category", searchCategory);
      if (searchCity) params.set("city", searchCity);
    }
    const path =
      searchQuery || searchCategory || searchCity
        ? `/events/search?${params.toString()}`
        : `/events?${params.toString()}`;
    try {
      const response = await api.get<EventCollection>(path);
      setEvents(response.events);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not load events right now.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isCurrent = true;
    void api
      .get<EventCollection>(
        "/events?page=1&limit=20&sortBy=startsAt&sortOrder=asc",
      )
      .then((response) => {
        if (isCurrent) setEvents(response.events);
      })
      .catch((caught: unknown) => {
        if (isCurrent) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Could not load events right now.",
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

  const categories = [...new Set(events.map((item) => item.category))].sort();
  const cities = [...new Set(events.map((item) => item.city))].sort();

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadEvents();
  }

  return (
    <>
      <section className="discovery-hero">
        <div className="hero-copy">
          <p className="eyebrow">A better night starts here</p>
          <h1>
            Find your
            <br />
            <em>next live moment.</em>
          </h1>
          <p className="hero-description">
            Concerts, theatre and good company. Find the event that makes the
            date.
          </p>
        </div>
        <div className="hero-stamp" aria-hidden="true">
          <span>MAKE</span>
          <strong>ROOM</strong>
          <span>FOR LIVE</span>
          <i>↗</i>
        </div>
        <div className="hero-baseline">
          <span>DISCOVER / BOOK / GO</span>
          <span>Events worth leaving home for</span>
        </div>
      </section>

      <section className="event-section" aria-labelledby="event-section-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">The good stuff</p>
            <h2 id="event-section-title">Upcoming events</h2>
          </div>
          <span className="section-index">01 — DISCOVER</span>
        </div>

        <form className="event-filters" onSubmit={submitSearch}>
          <label className="search-control">
            <span className="sr-only">Search events</span>
            <span className="search-icon" aria-hidden="true">
              ⌕
            </span>
            <input
              aria-label="Search events"
              type="search"
              placeholder="Artist, venue, event code..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="filter-control">
            <span className="sr-only">Category</span>
            <select
              aria-label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-control">
            <span className="sr-only">City</span>
            <select
              aria-label="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="">All cities</option>
              {cities.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <button className="button button-dark" type="submit">
            Search <span aria-hidden="true">↗</span>
          </button>
          {query || category || city ? (
            <button
              className="text-button clear-filter"
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("");
                setCity("");
                void loadEvents("", "", "");
              }}
            >
              Clear
            </button>
          ) : null}
        </form>

        {isLoading ? <LoadingState label="Finding events" /> : null}
        {error ? (
          <ErrorState message={error} onRetry={() => void loadEvents()} />
        ) : null}
        {!isLoading && !error && events.length === 0 ? (
          <EmptyState
            title="No events match just yet"
            message="Try another search or check back when new dates are announced."
          />
        ) : null}
        {!isLoading && !error && events.length > 0 ? (
          <div className="event-grid">
            {events.map((item, index) => (
              <EventCard key={item.id} event={item} index={index} />
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}

function EventCard({ event, index }: { event: Event; index: number }) {
  const soldOut = event.seatsAvailable < 1;
  return (
    <article className={`event-card event-card-${index % 4}`}>
      <Link
        to={`/events/${event.id}`}
        className="event-card-link"
        aria-label={`${event.name}, ${event.category}, ${event.city}`}
      >
        <div className="event-art" aria-hidden="true">
          <span className="art-number">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="art-category">{event.category}</span>
          <span className="art-glyph">
            {event.category.toLowerCase().includes("theatre")
              ? "✳"
              : event.category.toLowerCase().includes("comedy")
                ? "☻"
                : "♫"}
          </span>
          <span className="art-location">{event.city}</span>
        </div>
        <div className="event-card-body">
          <div className="event-card-title-row">
            <h3>{event.name}</h3>
            <span aria-hidden="true">↗</span>
          </div>
          <p className="event-venue">
            {event.venue} · {event.city}
          </p>
          <p className="event-date">{formatEventDate(event.startsAt)}</p>
          <div className="event-card-meta">
            <span
              className={
                soldOut ? "availability availability-out" : "availability"
              }
            >
              {soldOut ? "Sold out" : `${event.seatsAvailable} available`}
            </span>
            <span className="event-price">
              {formatMoney(event.priceMinor)}
              <small> / ticket</small>
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
