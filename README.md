# thebreathing.app, static site package

Built 30 December 2026. Static files only: no server code, no build step on the host.

## Deploy

- Serve the contents of this branch at the root of `https://thebreathing.app` (everything except this README).
- Every page is a folder with an `index.html`, so addresses end with a slash: `/what-the-flock/privacy/`.
  The host should serve `/x` as `/x/` (a redirect or a rewrite; most static hosts do this by default).
- 41 pages, about 5 MB. Page addresses are absolute from the root (`/img/…`, `/_astro/…`), so the package
  does not work from a subfolder.

## Addresses that must answer

Compiled into the iPhone app What the Flock 1.0.0 (5) and its App Store listing:

- `/what-the-flock/` app page
- `/what-the-flock/privacy/` privacy policy of that app
- `/what-the-flock/support/` support for that app

Kept from the current site:

- `/privacy/` and `/terms/`, the company's texts word for word (last revised 29 January 2024)

New: `/support/`, `/about/`, `/app/`, `/sound/`, `/workouts/`, `/patterns/`, `/goals/`, `/for/`, `/science/`,
`/developers/`, plus `sitemap-index.xml`, `robots.txt` (allows all), `llms.txt`, `workouts.json`, `patterns.json`.

## Before it goes public

- The email field in the footer is not connected to a list. It says so on the page and sends nothing.
- What the Flock's privacy page prints the company name and support@thebreathing.app, no postal address.
  Its date reads 29 December 2026 and should be the day it goes public.
- What the Flock's app page has no App Store button yet.
- The about page names six people, as on dx.thebreathing.app/about. Two of them are not on the 2026 team slide: confirm before it goes public.
