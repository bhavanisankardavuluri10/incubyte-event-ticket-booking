export function App() {
  return (
    <main className="min-h-screen bg-[#f6f7f2] px-6 py-12 text-[#20251f]">
      <section className="mx-auto max-w-5xl">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-[#426653]">
          Find your next night out
        </p>
        <h1 className="font-display text-4xl font-semibold">Events</h1>
        <p
          role="status"
          className="mt-8 border-t border-[#d6ddd4] py-6 text-[#58635a]"
        >
          No events available.
        </p>
      </section>
    </main>
  );
}
