# ProJenius Admin Portal

The Admin Portal is a React and Vite single-page application. It authenticates against the ProJenius Express API using portal-specific HTTP-only cookies, CSRF tokens, and the `X-Portal: admin` request header.

## Local development

Requirements: Node.js 22 or newer and npm.

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`. For local development, use `http://localhost:5000/api`.
3. Start the frontend with `npm run dev` (Vite serves the Admin Portal on port 5173).
4. Build for verification with `npm run build`; use `npm run preview` to serve the built files locally.

The API origin must also be allowed by backend `CLIENT_ORIGINS`. Do not put API keys or secrets in Vite environment variables; these values are exposed to browser code.

## Deployment preparation

Deploy this repository as a Vercel Vite project with the repository root as the project root and `npm run build` as the build command. Set `VITE_API_BASE_URL` in Vercel to the backend API base URL, including `/api`. Configure the exact Admin Portal origin in backend `CLIENT_ORIGINS`. For cross-site cookie authentication, set backend `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true` over HTTPS. The included `vercel.json` routes client-side URLs through `index.html`.

Employee ID-card generation uses this repository's own card generator and official template, so the Admin Portal can build independently of the Staff Portal source tree.

Deployment is not performed by this repository setup.