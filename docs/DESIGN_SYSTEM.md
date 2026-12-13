# SideStage Design System

Generated and audited with `ui-ux-pro-max` for the Incubyte Event Ticket Booking Platform.

## 1. Design Philosophy

- **Brand Direction**: Editorial, trustworthy, and vibrant live-event ticketing (`SIDESTAGE`).
- **Clarity Over Clutter**: Real-time seat availability, clear pricing, and unambiguous booking/cancellation states without fake statistics or dark patterns.
- **Accessibility First**: 4.5:1+ contrast, visible `:focus-visible` rings, semantic HTML (`<nav>`, `<main>`, `<button>`), and `prefers-reduced-motion` support.

## 2. Color Tokens

Defined in `frontend/src/styles.css`:

| Token           | Hex       | Usage                              |
| --------------- | --------- | ---------------------------------- |
| `--paper`       | `#f4f3ec` | Primary page background            |
| `--surface`     | `#fffefa` | Elevated cards and panels          |
| `--ink`         | `#1d2924` | Primary text                       |
| `--muted`       | `#68726d` | Secondary labels and metadata      |
| `--line`        | `#d7dcd5` | Borders and hairlines              |
| `--forest`      | `#204e43` | Primary brand accent & navigation  |
| `--forest-deep` | `#173a32` | Hover/active primary state         |
| `--coral`       | `#e96748` | Primary CTA & focus ring           |
| `--coral-light` | `#fae1d8` | Soft highlight / badge background  |
| `--danger`      | `#a94335` | Destructive actions & error alerts |

## 3. Typography

- **Display**: `Manrope` (`font-weight: 500–800`) for headings, event titles, and section headers.
- **Body**: `DM Sans` (`font-weight: 400–700`, base `16px`, line-height `1.5`) for readable copy, forms, and metadata.

## 4. Layout, Spacing & Responsive Breakpoints

- **Breakpoints**: Mobile-first (`375px`+), Tablet (`768px`), Desktop (`1024px`–`1440px`).
- **Navigation**: Sticky/clean header with skip-to-content link (`#main-content`), primary nav, and account controls.
- **Cards & Grids**: Responsive CSS Grid for event discovery, booking history, and admin inventory.

## 5. Components & Interaction Rules

- **Buttons**: Minimum `44×44px` touch target, `cursor: pointer`, smooth `150–300ms` transitions, disabled states with clear loading text.
- **Forms & Validation**: Visible `<label>` elements, inline field errors, `role="alert"` error summaries, and preserved user input on failed submit.
- **Feedback**: Explicit loading, empty, and error states on every data-fetching view.
