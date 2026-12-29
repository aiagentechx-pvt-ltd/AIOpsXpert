# ⚠️ Rule Priority

If multiple files conflict:

1. AIOPSXPERT_FRONTEND_MANIFESTO.md

2. UI_RULES.md

3. FRONTEND_RULES.md

Priority order:

Product Philosophy

↓

Visual Design

↓

Engineering Implementation

Never override a higher-level rule.

# 🎨 AIOpsXpert Frontend Rules

Every agent and engineer MUST read this file before writing any frontend code in `apps/web` (this repo) or in the mobile app (the separate `aiopsxpert-mobile` repo). These rules apply to BOTH platforms unless marked `[WEB ONLY]` or `[MOBILE ONLY]`.

Also read: `AGENTS.md`, `UI_RULES.md`, `AIOPSXPERT_FRONTEND_MANIFESTO.md`, `API_SPEC.md`, `ERROR_HANDLING.md`

---

# 🏗️ Technology Stack

| Platform | Framework | Styling | State | i18n | Router |
|---|---|---|---|---|---|
| **Web** (`apps/web`) | Next.js 15 (App Router, React 19) | Tailwind CSS 4 + Radix UI | React Server Components + `useState`/`useReducer` for client | `next-intl` | App Router file-based |
| **Mobile** (`aiopsxpert-mobile` repo) | React Native 0.76 | React Native StyleSheet + platform-specific | React Context + `useReducer` | `react-i18next` | React Navigation |
| **Shared UI** (`libs/ui`) | React components (web-only currently) | Tailwind via `class-variance-authority` | Props-only, no internal state | n/a | n/a |

---

# 📐 Design System

## Color Palette

Use CSS custom properties defined in `apps/web/src/app/globals.css`. Never use raw hex/rgb values in components.

```css
/* Required design tokens — define in globals.css */
--background:       /* page background */
--foreground:       /* primary text */
--card:             /* card background */
--card-foreground:  /* card text */
--primary:          /* brand primary (buttons, links) */
--primary-foreground: /* text on primary */
--secondary:        /* secondary actions */
--muted:            /* muted backgrounds */
--muted-foreground: /* muted text */
--accent:           /* highlights */
--destructive:      /* error/delete actions */
--border:           /* borders */
--ring:             /* focus rings */
--success:          /* success states (green) */
--warning:          /* warning states (amber) */
--info:             /* info states (blue) */
```

### Rules

1. **Dark mode support is mandatory.** The application UI must look pristine in both Light and Dark themes. Toggle via `next-themes` on web.
2. **Never hard-code raw colors** (e.g., `text-white`, `text-black`, `bg-[#111c44]`, `border-white/10`). You are strictly FORBIDDEN from using these without dual-theme support.
3. **Use Semantic Tokens First:** Exclusively use Tailwind semantic tokens (`text-foreground`, `bg-card`, `border-border`, `text-muted-foreground`) which automatically adapt to both themes via `globals.css`.
4. **Mandatory Dual-Theme Variants:** If a raw color class is absolutely required, you MUST provide its Light theme counterpart and prefix the dark color with `dark:` (e.g., `bg-white dark:bg-[#111c44] text-slate-900 dark:text-white border-slate-200 dark:border-white/10`).
5. **Hover and focus on the accent:** Use `hover:bg-accent-pair` or `focus:bg-accent-pair`, which sets the background and its text together. A class that sets another background then replaces both.
6. **Tenant theming:** Primary and secondary colors may come from IAM JWT claims (`theme.primary_color`). Design tokens must be overridable at runtime.

## Typography

| Element | Web (Tailwind) | Mobile (RN) | Weight |
|---|---|---|---|
| Page title (h1) | `text-2xl font-bold tracking-tight` | `fontSize: 24, fontWeight: '700'` | Bold |
| Section title (h2) | `text-xl font-semibold` | `fontSize: 20, fontWeight: '600'` | Semibold |
| Card title (h3) | `text-lg font-medium` | `fontSize: 18, fontWeight: '500'` | Medium |
| Body text | `text-sm` | `fontSize: 14` | Regular |
| Caption / label | `text-xs text-muted-foreground` | `fontSize: 12, color: colors.muted` | Regular |

### Rules

1. **Font:** Use `Inter` as the primary font (loaded via `next/font/google` on web, installed as asset on mobile).
2. **One `<h1>` per page.** Use heading hierarchy (`h1` → `h2` → `h3`).
3. **Line height:** Minimum `1.5` for body text, `1.2` for headings.

## Spacing & Layout

1. **Base unit:** `4px` (Tailwind default). Use Tailwind spacing scale (`p-4` = 16px, `gap-6` = 24px).
2. **Page padding:** `px-6 py-4` on desktop, `px-4 py-3` on mobile.
3. **Card padding:** `p-4` minimum.
4. **Grid system:** Use CSS Grid or Flexbox. No float layouts.
5. **Max content width:** `1440px` for desktop pages, centered with `mx-auto`.

## Icons

1. **Web:** Use `lucide-react` (already installed). Import individual icons, never the entire library.
2. **Mobile:** Use `react-native-vector-icons` or `lucide-react-native`.
3. **Size:** Default icon size is `16px` (`size={16}`) for inline, `20px` for buttons, `24px` for standalone.
4. **Always pair icons with text labels** for accessibility (or use `aria-label`).

---

# 📱 Responsive & Mobile-First Design

## Breakpoints

| Breakpoint | Pixels | Target | Tailwind prefix |
|---|---|---|---|
| Mobile | `< 768px` | Phone screens | (default — no prefix) |
| Tablet | `≥ 768px` | iPad, field supervisor tablets | `md:` |
| Desktop | `≥ 1024px` | Supervisor workstations | `lg:` |
| Wide | `≥ 1280px` | Large monitors, dashboards | `xl:` |

## Rules

1. **[WEB] Design mobile-first.** Write base styles for mobile, then add `md:` and `lg:` overrides. Never write desktop-only styles without a mobile fallback.
2. **[WEB] Test at 3 breakpoints minimum:** 375px (phone), 768px (tablet), 1280px (desktop).
3. **[WEB] Sidebar navigation** collapses to a hamburger menu below `lg:` (1024px).
4. **[WEB] Data tables** switch to card-based layouts below `md:` (768px). Never use horizontal-scroll tables on mobile.
5. **[WEB] Touch targets** must be at least `44px × 44px` on all interactive elements.
6. **[MOBILE] Follow platform conventions:** iOS Human Interface Guidelines (HIG) and Material Design 3.
7. **[MOBILE] Touch targets** minimum `44pt × 44pt` (iOS) / `48dp × 48dp` (Android). Field workers may wear gloves — make targets generous.
8. **[MOBILE] Bottom navigation** for primary sections. No hamburger menus on mobile.

---

# ⚡ Performance & Lighthouse

## Targets

| Metric | Web Target | Mobile Target |
|---|---|---|
| Lighthouse Performance | ≥ 90 | N/A |
| Lighthouse Accessibility | ≥ 95 | N/A |
| Lighthouse Best Practices | ≥ 90 | N/A |
| Lighthouse SEO | ≥ 90 (public pages) | N/A |
| First Contentful Paint (FCP) | < 1.5s | < 2s (app launch) |
| Time to Interactive (TTI) | < 3s | < 2.5s |
| Largest Contentful Paint (LCP) | < 2.5s | N/A |
| Cumulative Layout Shift (CLS) | < 0.1 | N/A |
| API Response (p95) | < 500ms | < 500ms |
| Offline Task Completion | N/A | < 500ms |
| JS Bundle (gzipped) | < 300KB per route | < 15MB APK |

## Rules

1. **[WEB] Lazy load all page-level components** using `next/dynamic` with a loading skeleton:
   ```typescript
   const WorkOrderTable = dynamic(() => import('./WorkOrderTable'), {
     loading: () => <TableSkeleton rows={5} />,
     ssr: false, // only if client-only
   });
   ```
2. **[WEB] Lazy load heavy dependencies** (chart libraries, rich text editors, PDF viewers) — never bundle them in the initial load.
3. **[WEB] Use `next/image`** for all images — never use raw `<img>` tags. Set explicit `width` and `height` to prevent CLS.
4. **[WEB] Prefetch critical routes** using `<Link prefetch>` for dashboard, work orders, and assets pages.
5. **[WEB] Code split by route** — Next.js App Router does this automatically. Do NOT import from other route segments.
6. **[WEB] Virtual scrolling** for lists with > 100 items (asset lists, work order history, audit logs). Use `react-virtual` or `@tanstack/react-virtual`.
7. **[WEB] Skeleton loading states** on EVERY data-fetching component. Never show a blank screen while loading.
8. **[MOBILE] Use `FlatList` with `getItemLayout`** for all lists (never `ScrollView` with map).
9. **[MOBILE] Memoize components** with `React.memo` for list items.
10. **[MOBILE] Cache API responses** in local storage for instant re-renders on revisit.
11. **No console.log in production** — use structured logging or remove entirely.
12. **No unused imports or dead code** — tree-shaking depends on clean imports.

---

# 🌐 Internationalization (i18n)

## Rules (BOTH PLATFORMS)

1. **NO hardcoded user-facing strings.** Every visible string MUST come from a locale file.
2. **Locale file structure** — organize by feature/page:
   ```
   apps/web/src/locales/
     en.json
     es.json
   ```
   ```json
   {
     "common": { "save": "Save", "cancel": "Cancel", "delete": "Delete", "loading": "Loading..." },
     "nav": { "dashboard": "Dashboard", "workOrders": "Work Orders", "assets": "Assets" },
     "workOrders": { "title": "Work Orders", "create": "Create Work Order", "status": { "created": "Created", "assigned": "Assigned" } },
     "errors": { "notFound": "Not found", "unauthorized": "Unauthorized" }
   }
   ```
3. **Key naming convention:** `{feature}.{element}.{variant}` — e.g., `workOrders.status.inProgress`.
4. **[WEB] Use `useTranslations()` hook** from `next-intl` in every component:
   ```typescript
   const t = useTranslations('workOrders');
   return <h1>{t('title')}</h1>;
   ```
5. **[MOBILE] Use `useTranslation()` hook** from `react-i18next`:
   ```typescript
   const { t } = useTranslation('workOrders');
   return <Text>{t('title')}</Text>;
   ```
6. **Dates and numbers:** Format using locale-aware formatters (`Intl.DateTimeFormat`, `Intl.NumberFormat`), NOT hardcoded formats.
7. **Enums (statuses, priorities, types):** Translate on the CLIENT side using `intlCode` from API responses. The API returns machine-readable values (`in_progress`), the client maps to display text (`In Progress` / `En Progreso`).
8. **Pluralization:** Use ICU message format for plurals:
   ```json
   "workOrderCount": "{count, plural, =0 {No work orders} one {# work order} other {# work orders}}"
   ```
9. **Minimum locales at launch:** `en` (English), `es` (Spanish).
10. **Every locale file must have identical keys.** CI should validate this. Missing keys = build failure.

---

# ♿ Accessibility (a11y)

## Rules (BOTH PLATFORMS)

1. **WCAG 2.1 AA compliance** is mandatory.
2. **Color contrast:** Minimum `4.5:1` for body text, `3:1` for large text (≥18px bold or ≥24px).
3. **Focus indicators:** Every focusable element must have a visible focus ring (`ring-2 ring-ring`).
4. **Keyboard navigation:** All interactive elements must be reachable and operable via keyboard (Tab, Enter, Escape, Arrow keys).
5. **ARIA labels:** All icon-only buttons must have `aria-label`. All form inputs must have associated `<label>`.
6. **Semantic HTML [WEB]:** Use `<header>`, `<main>`, `<nav>`, `<aside>`, `<section>`, `<article>` appropriately.
7. **Screen reader support [MOBILE]:** Use `accessibilityLabel`, `accessibilityRole`, `accessibilityState` on all interactive elements.
8. **Error announcements:** Form validation errors must be announced to screen readers (`role="alert"` or `aria-live="polite"`).
9. **Skip navigation link [WEB]:** Include a "Skip to main content" link as the first focusable element.
10. **No auto-playing media** without user consent.

---

# 🧩 Component Patterns

## Rules

1. **Shared components go in `libs/ui`.** Page-specific components stay in `apps/web/src/components/`, or in `src/components/` of the `aiopsxpert-mobile` repo.
2. **Component file structure:**
   ```
   components/
     WorkOrderCard/
       WorkOrderCard.tsx      ← component
       WorkOrderCard.test.tsx ← tests (optional for UI-only)
       index.ts               ← re-export
   ```
3. **Props interface:** Every component must have an explicit TypeScript interface for props. No `any` types.
4. **No business logic in components.** Components render UI. Business logic lives in hooks, services, or backend.
5. **Controlled components:** Form inputs should be controlled (value + onChange), not uncontrolled.
6. **Loading, error, and empty states:** Every data-fetching component must handle all three states:
   ```typescript
   if (isLoading) return <Skeleton />;
   if (error) return <ErrorCard message={t('errors.loadFailed')} />;
   if (items.length === 0) return <EmptyState icon={<Inbox />} message={t('workOrders.empty')} />;
   return <WorkOrderList items={items} />;
   ```
7. **Form Input Visibility (PhonePe/Flipkart Standard):** Never use invisible "glass" inputs in light mode. All text inputs, textareas, and dropdowns MUST have clear, high-contrast borders (e.g., `border-slate-300` in light mode), a solid background (e.g., `bg-white`), and a highly visible focus state (e.g., `focus:ring-2 focus:ring-primary focus:border-primary`). Users must instantly recognize interactive fields.
8. **No inline styles [WEB].** Use Tailwind classes or CSS modules. Exception: dynamic values from API (e.g., tenant theme color).
9. **Component size limit:** If a component exceeds 200 lines, split it into sub-components.
10. **Dashboard KPI Layouts (Premium UI Standard):** Avoid placing massive vertical widget blocks at the top of pages, as they push critical data tables below the fold. Instead, prefer sleek, horizontal "KPI Banners" consisting of small, individual metric cards arrayed in a grid (e.g., `grid-cols-1 md:grid-cols-4 lg:grid-cols-6`). This ensures top-level metrics are visible at a glance without sacrificing vertical screen real estate.

---

# 📡 Data Fetching

## Rules

1. **[WEB] Use React Server Components** for initial data loads where possible (dashboard, lists). Only use client components for interactive parts.
2. **[WEB] Use `fetch` in Server Components** with proper caching:
   ```typescript
   const data = await fetch(`${API_BASE}/work-orders`, {
     headers: { 'X-Tenant-Id': tenantId, Authorization: `Bearer ${token}` },
     next: { revalidate: 60 }, // cache for 60 seconds
   });
   ```
3. **[WEB] Use `SWR` or `React Query`** for client-side data fetching with stale-while-revalidate.
4. **[MOBILE] Use `React Query`** for all API calls — provides caching, retry, and background refetch.
5. **API client:** Use `libs/api-client` for all API calls. Never call `fetch` directly with raw URLs.
6. **Error handling:** All API calls must handle errors gracefully. Show user-friendly error messages using `intlCode` from the API response.
7. **Pagination:** All list views must implement pagination. Default page size: 20 items. Show page controls or infinite scroll.
8. **Optimistic updates:** For status changes (start task, complete task), update UI immediately and revert on failure.

---

# 📴 Offline Support [MOBILE ONLY]

## Rules

1. **Offline-first architecture.** The app must work without internet for task execution.
2. **Local storage:** Use SQLite or WatermelonDB for offline data persistence.
3. **Queue offline actions** as `EdgeEvent` records with `sync_status: 'pending'`.
4. **Sync on reconnection** — process pending events in chronological order.
5. **Show offline indicator** in the app header when no network is detected.
6. **Cache asset data and assigned work orders** locally for offline access.
7. **Photo capture** must work offline — queue photo uploads for sync.
8. **Conflict resolution** follows the rules in `docs/product/aiopsxpert-spec.md` (completion wins, evidence merges).

---

# 🔒 Security (Frontend)

## Rules

1. **Never store JWT in `localStorage`.** Use `httpOnly` cookies on web, secure storage on mobile.
2. **Never expose API keys or secrets** in client-side code.
3. **Sanitize all user inputs** before rendering (XSS prevention).
4. **Never trust client-side role/permission checks alone.** They are UX convenience; the API enforces authorization.
5. **CSRF protection [WEB]:** Use `SameSite=Strict` cookies.
6. **Deep link validation [MOBILE]:** Validate all deep link parameters before processing.

---

# 📋 SEO [WEB ONLY]

## Rules

1. **Every page must have a unique `<title>` tag** (via Next.js `metadata` export).
2. **Every page must have a `<meta description>`.**
3. **One `<h1>` per page.**
4. **Use semantic HTML** (`header`, `main`, `nav`, `section`).
5. **All images must have `alt` text.**
6. **Structured data** (JSON-LD) on public-facing pages where applicable.
7. **Sitemap** auto-generated for public pages.
8. **Canonical URLs** set to prevent duplicate content.

---

# 🧪 Frontend Testing

## Rules

1. **Unit tests** for utility functions, custom hooks, and complex component logic.
2. **Integration tests** for critical user flows (work order creation, task execution).
3. **[WEB] Use Playwright** for E2E browser tests (future).
4. **[MOBILE] Use React Native Testing Library** for component tests.
5. **Visual regression:** Screenshot comparison for critical pages (future).
6. **i18n test:** CI validates all locale files have matching key sets.
7. **Accessibility test:** Use `axe-core` in automated tests to catch a11y violations.

---

# ⚠️ Frontend Anti-Patterns

* ❌ Hardcoded strings visible to users — use i18n
* ❌ `any` type in TypeScript — use proper types
* ❌ Inline styles on web — use Tailwind
* ❌ `console.log` in production — remove or use logger
* ❌ Fetching data in `useEffect` on web — use Server Components or SWR
* ❌ Importing entire icon libraries — import individual icons
* ❌ Unbounded lists without virtualization — use virtual scrolling for > 100 items
* ❌ Missing loading/error/empty states — handle all three
* ❌ Business logic in components — move to hooks/services/backend
* ❌ Raw color values (`text-white`, `bg-black`) without a `dark:` variant pair — always use semantic tokens (`bg-card`) or dual-theme variants (`bg-white dark:bg-black`)
* ❌ Desktop-only layouts — always provide mobile fallback
* ❌ Missing `alt` text on images
* ❌ Using `ScrollView` with `.map()` on mobile — use `FlatList`
