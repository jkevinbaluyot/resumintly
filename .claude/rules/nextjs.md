# Next.js rules

This repo runs a Next.js version newer than your training data. Before using an API you are unsure of, read its guide in `node_modules/next/dist/docs/`.

## Static export (`output: 'export'`)

The app is a fully static site: `next build` emits HTML/CSS/JS to `out/`, served by Netlify static hosting. There is no Node.js server at runtime.
`next.config.ts` does not set `output: 'export'` yet (that lands with the deploy ticket), but all code must already obey these limits.
Source: `node_modules/next/dist/docs/01-app/02-guides/static-exports.md` ("Unsupported Features").
`next.config.ts` sets `cacheComponents: true`. Whether it stays on alongside `output: 'export'` is decided in the deploy ticket; until then follow the Cache Components forms below (`node_modules/next/dist/docs/01-app/02-guides/migrating-to-cache-components.md`).

- Never use Server Actions (`'use server'` functions, form `action` pointing at the server). They need a server.
- Route Handlers: only `GET`. Never read the `Request` in one; it runs once at build time. Put data access in a separate `'use cache'` function that the handler calls. Never export `dynamic` (not allowed with `cacheComponents`).
- Never call `cookies()`, `headers()` or `draftMode()`. There is no request at runtime to read them from.
- Never use ISR: no `revalidate` exports, no `revalidate` options on `fetch`, no `revalidatePath`/`revalidateTag`.
- Never add `proxy.ts` (formerly `middleware.ts`; renamed in Next.js 16).
- Never add `rewrites`, `redirects` or `headers` to `next.config.ts`. They need a server.
- Dynamic routes (`[slug]`) must export `generateStaticParams()` returning every path to build (at least one; `[]` fails the build). Never export `dynamicParams` (not allowed with `cacheComponents`). Unlisted params have no server to render them; call `notFound()` in the page when a param doesn't resolve to real data.
- Never use intercepting routes (`(.)folder`, `(..)folder`).
- `next/image`: pass `unoptimized` (or set `images.unoptimized: true` in config) or use a custom loader that builds static URLs. The default loader needs the server's image optimizer.

## No backend, no tracking

Resume data is personal and never leaves the browser.

- Never add Netlify Functions, Edge Functions, `netlify/functions/`, or any serverless/API endpoint. Hosting is static files only.
- Never add analytics, tracking pixels, telemetry or third-party scripts that send user data (e.g. Google Analytics, Vercel Analytics, Plausible, Sentry).
- Never set or read cookies (`document.cookie`, cookie libraries, cookie consent banners). Persist state in localStorage (via the Zustand persist store once it is added).
- Never send resume data to an external service. Export (PDF, JSON) happens client-side.

### When a request needs a server

Do not build it, and do not reach for a Netlify Function, an analytics service or a cookie instead. Say that it needs a server and that this app has none, then propose a client-only option (e.g. localStorage, client-side generation, a `mailto:` link for "contact me") or ask the user how to proceed.

## App Router conventions

- Put route files (`page.tsx`, `layout.tsx`, `loading.tsx`, `not-found.tsx`) in `app/`. Keep only route-specific code there.
- Put shared UI in `components/` and non-UI logic (helpers, types, schemas) in `lib/`.
- Set titles and meta tags with the Metadata API (`export const metadata` or `generateMetadata`), never a manual `<head>`. It only works in Server Components, so export it from a page or layout without `'use client'`.
- Load fonts with `next/font` (`next/font/google` or `next/font/local`). Fonts are self-hosted at build time, so the browser makes no requests to Google.
- Use `next/link` for internal navigation, never a bare `<a href="/...">`. Use `<a>` only for external URLs, `mailto:` and downloads.
- Use `next/image` (with the limits above) for raster images, not `<img>`.
