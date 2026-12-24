# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Ganit Quest is a full-stack internal challenge platform for ~200 DevOps/engineering teams. Employees earn points by completing technical challenges posted by admins. Two roles: **employee** (browse/submit) and **admin** (create/review/analyze). The UI design was imported from a Claude Design prototype (project ID: `4784490b-f9f7-4f1a-9ca8-708d6f5d34b8`).

## Monorepo structure

```
frontend/   React 18 + Vite 8 + TypeScript → deploys to Vercel
backend/    Express 5 + TypeScript          → deploys to Railway
schema.sql  Supabase (PostgreSQL) schema — run once in the Supabase SQL editor
```

## Commands

### Frontend (`cd frontend`)

```bash
npm run dev       # dev server at http://localhost:5173
npm run build     # tsc then vite build → dist/
npm run preview   # preview production build
```

### Backend (`cd backend`)

```bash
npm run dev       # ts-node-dev with hot reload, port 3001
npm run build     # tsc → dist/
npm start         # node dist/index.js (production)
```

Neither project has a test suite yet.

## Environment variables

**`backend/.env`** (copy from `backend/.env.example`):
- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — service role key (server-side only, never in frontend)
- `JWT_SECRET` — long random string for signing tokens
- `FRONTEND_URL` — allowed CORS origin (e.g. `http://localhost:5173`)
- `PORT` — defaults to 3001

**`frontend/.env`** (copy from `frontend/.env.example`):
- `VITE_API_URL` — backend base URL (e.g. `http://localhost:3001`)

## Architecture

### Authentication flow

1. User registers or logs in via `POST /auth/register` or `/auth/login`
2. Backend returns a JWT containing `{ id, email, name, role }`
3. Frontend stores it in `localStorage` as `ss_token`
4. `frontend/src/api/client.ts` attaches it as `Authorization: Bearer <token>` on every request
5. `backend/src/middleware/auth.ts` — `requireAuth` decodes the JWT and sets `req.user`; `requireAdmin` gates admin-only routes

### Frontend routing

`react-router-dom`. `App.tsx` defines the routes inside one shell (`Sidebar`, `TopNav`, a scrolling `.app-content`); admin routes are wrapped in `RequireAdmin`. Page titles live in `PAGE_META` in `components/TopNav.tsx`, so a new page needs a route, a sidebar link and an entry there.

- Employee: `/challenges`, `/my-challenges`, `/my-team`, `/news`, `/leaderboard`, `/profile` → `pages/`
- Admin: `/admin/challenges`, `/admin/create`, `/admin/review` → `pages/admin/`

There is no notifications page or analytics page any more. The backend still records notifications and serves `/notifications` and `/analytics`, but the frontend only uses the notification stream, for the admin's live review count.

The sidebar collapses to a strip of icons on screens wider than 900px (`Sidebar.tsx`, remembered in localStorage as `gq_sidebar_collapsed`); the phone drawer always shows in full.

### State management

- `AuthContext` (`context/AuthContext.tsx`) — current user, token, login/logout. Persists token in localStorage.
  - Admins can switch to employee view ("View as" in the sidebar, for testing; kept per tab in sessionStorage). `user.role` then reads `'employee'` so every screen follows, and `isAdmin` keeps the real role. The server still sees an admin and leaves out `my_submission_*` on challenges, so pages fill those in with `withMySubmissions` from `api/client.ts`.
- `AppContext` (`context/AppContext.tsx`) — the admin's count of submissions waiting for review, kept live from the notification stream, and `questTotal`: the points of every quest on All Quests (open and closed), which that page sets while it is open. The top bar shows it as coin × total; on other admin pages it shows only the coin. Employees see their own points there.
- No global state library. All data fetched per-page with `useEffect` + the API client functions.

### Backend route structure

All routes are registered in `backend/src/index.ts`. Each route file exports an Express Router:

| Route file | Prefix | Notable behaviour |
|---|---|---|
| `auth.ts` | `/auth` | bcrypt password hashing; JWT sign with 7d expiry |
| `challenges.ts` | `/challenges` | GET enriches with `entry_count`, `my_submission_status`, `my_submission_id`, `my_submission_type`; POST auto-creates a news post |
| `submissions.ts` | `/submissions` | Approval: needs `share` (100, 75 or 50, the percent of the points to give), then `increment_points` RPC + news post + SSE notification; Rejection: thread message + SSE notification; also handles `/:id/messages`, `/:id/resubmit` |
| `picks.ts` | `/picks` | Employee must pick a challenge before submitting — `GET /my`, `POST /`, `DELETE /:challengeId` |
| `leaderboard.ts` | `/leaderboard` | Employees with points, highest first; people level on points share a place (1, 2, 2, 4), and `/profile` places people the same way. All time uses `users.points`; `?period=month` adds up this month's `points_awarded`, split across `team_member_ids` the way approval split it. Reads in pages of 1,000 rows |
| `news.ts` | `/news` | Aggregates reaction counts; toggling same reaction type removes it; reactions emit SSE notifications |
| `samples.ts` | `/challenges/:id/samples` | Sample input files: `GET` (links that last an hour, for anyone who can see the challenge), `POST` (admin; the raw file as `application/octet-stream`, its name in `X-File-Name`), `DELETE /:fileId` (admin) |
| `notifications.ts` | `/notifications` | `GET /stream` SSE endpoint for real-time push; `PUT /read-all`; `PUT /:id/read` for single-read |
| `analytics.ts` | `/analytics` | Admin-only; approval_rate, pending_count, top_employees, submissions_by_week, team_stats + existing KPIs |
| `profile.ts` | `/profile` | Returns user + submissions + badges + computed rank + total_employees |

### Real-time notifications

`backend/src/lib/sseManager.ts` — singleton `Map<userId, Set<Response>>`. Call `sseManager.emit(userId, data)` after any `notifications` insert to push to connected clients. Frontend subscribes via `EventSource` at `GET /notifications/stream?token=<jwt>` (token in query param because EventSource cannot set headers).

### Challenge status: draft → open ⇄ closed

`challenges.status` is `'draft' | 'open' | 'closed'`. Drafts skip required-field checks, announce nothing, and are left out of `GET /challenges` unless an admin passes `includeDrafts=true`. Moving `draft → open` in `PUT /challenges/:id` validates the challenge, then creates the news post and notifies employees. A published challenge can't go back to draft. Drafts live on Create Quest, under its Drafts tab (`components/admin/DraftList.tsx`), never on All Quests; an admin resumes one at `/admin/create?draft=<id>`, and `ChallengePreview` renders the same `ChallengeCard` and `ChallengeModal` employees see.

Challenge points are editable after publishing, so report past earnings from `submissions.points_awarded`, never from `challenges.points`. Admins pick points from a list, `POINT_CHOICES` in `lib/format.ts` (100 to 500), in both Create Quest and Edit Challenge; a challenge saved with another amount keeps it as a choice. The backend still accepts any whole number from 1 to 10,000.
### Pick → Submit flow

Employees must **Pick** a challenge (via `POST /picks`) before the Submit button appears. Picks are stored in the `picks` table. After submitting, the pick is superseded by the submission. The `Challenges` page loads picks in parallel with challenges on mount.

### Submission threads

After admin reviews (approve/reject), employees see a "View thread" button on their submission status chip. This opens `SubmissionThread.tsx` which shows the back-and-forth message thread (`submission_messages` table). Rejected submissions show a "Revise & Resubmit" flow with format selection.

### Submission formats

`submission_type` column on `submissions`: `'text' | 'github_url' | 'presentation_url' | 'folder_url'` — all URL-based (no file storage). Selected via radio-style buttons in the submit form and resubmit panel.

### Sample inputs on challenges

Admins can attach a sample input to a challenge: `challenges.sample_text`, plus up to 10 images or documents (10 MB each) listed in `challenges.sample_files` (`{ id, name, type, size, path }`). The files live in the private Supabase storage bucket `challenge-samples` and are only reached through short-lived signed links. The allowed types are in `backend/src/routes/samples.ts` and `frontend/src/lib/samples.ts`: change both together. In the forms, `useSampleFiles` in `components/admin/SampleInputs.tsx` holds new and removed files until the challenge is saved; Create Quest saves a draft, uploads, then publishes, so employees never see a challenge without its files. Deleting a challenge removes its files.

### Database (Supabase / PostgreSQL)

Key tables: `users`, `challenges`, `submissions`, `picks`, `submission_messages`, `news_posts`, `reactions`, `notifications`, `badges`.

The `increment_points(user_id, amount)` Supabase RPC (defined in `schema.sql`) atomically updates user points — always use this instead of a direct UPDATE when awarding points.

Submission approval is a multi-step transaction in `submissions.ts PUT /:id/review`: update status → call RPC → insert news post → insert notification. These are sequential awaits, not a DB transaction, so keep that in mind if adding error handling.

### Styling

`frontend/src/index.css` is the design system: colour and spacing tokens as CSS variables, then plain component classes (`.btn`, `.panel`, `.table`, `.figures`, `.input`...). Use those first; keep inline styles for one-offs. No CSS modules, and no Tailwind classes in pages.

The look is an 8-bit treasure hunt, in the spirit of the NES Super Mario games:

- The world: a sky-blue page (`--sky` `#5c94fc`) with pixel clouds drifting behind it (`World`), and grass, bricks, hills and a pipe at the end of every page (`Ground`). A dark navy heads-up bar (`--hud`) runs along the top and the sidebar.
- What you read sits on parchment (`--paper`) inside a notched pixel frame: `border: 3px solid var(--ink); border-image: var(--frame) 1 / 3px stretch; background-clip: padding-box`. Corners are square everywhere (no border-radius, also in Motion's inline styles).
- Colours: green is for actions; gold is only for coins, which is how points are shown; orange is urgent or waiting for review; red is a revision, a delete or an error; stone grey is closed; a dashed frame is a draft; ink-filled is selected. Don't add colours.
- Solid buttons are raised blocks (light top edge, dark bottom edge, hard shadow) that rise on hover and press in. Panels and cards cast a soft offset shadow (`--cast`).
- Fonts: Press Start 2P (`--display`) for page titles, panel headings and numbers; Geist Pixel (`--font`) for everything you read; VT323 (`--mono`) for codes and sample text. All three come from Google Fonts (`index.html`). Geist Pixel has one weight, so its bold is thickened by the browser. Pixelify Sans, used before it, drew 5 almost like an S: check digits and lone capitals (avatar initials) before trying another reading font. Press Start 2P is drawn on an 8px grid, so set it only at 16, 24 or 32px; small labels (tags, badges, table headers) are Geist Pixel bold. Sentence case, no text under 12px.
- Flat colour only: no blur or glow. Gradients only as pixel patterns (the checker behind dialogs, the blocks in a bar).
- Every looping animation must stop under `prefers-reduced-motion` (the rule at the end of the motion section does this for CSS).
- Layout breakpoints: 1180, 900 (sidebar becomes a drawer) and 720 (phone, 44px controls).

Pixel art lives in `components/pixel.tsx`: a sprite is rows of characters, one per pixel, turned into SVG paths (`draw`); clouds and hills are worked out from circles. Sprites only scale by whole numbers. It has `Coin`, `SpinCoin` (spins and floats; the top bar's coin counter counts up to new points and hops when clicked, see `TopNav.tsx`), `Coins` (an amount of points: coin + number, read as "150 points"), `CHEST`, `CROWNS` (1st to 3rd), `World` and `Ground`, plus `EXPLORERS`, `WINNERS` and `Soil`, used on Submission Review (each submission is a scene with its sender) and for the leaderboard's podium (top three on brick steps, everyone else in the table below; shirts match the avatar colours, so change `SHIRTS` and `.avatar--c*` together). Show points with `Coins` (or `Points`/`Earned` in `kit.tsx`), not the word "pts".

Shared pieces: `components/kit.tsx` (Avatar, Status, Tabs, Notice, Empty, Loading, Bar, Message...), `components/Dialog.tsx` (native `<dialog>`; use it for every modal), `components/admin/BigField.tsx` (long text in the quest forms: clicking the box opens it in a large window), `components/SubmitForm.tsx` (first submission and revisions), `lib/format.ts` (dates, plurals, and `SHARES`, the 100/75/50% an admin can give, which mirrors the backend: change both together).

Challenges, both roles: a list item grows into its dialog. `morph(id)` in `components/smoothui.tsx` gives the item and the dialog matching `layoutId`s, `Dialog` takes `morphId`, and the dialog needs an `AnimatePresence` around it. `ChallengeHead` and `ChallengeIcon` (icon chosen from title and category keywords) are shared; Everyone always sees a challenge's full points, however many have finished. On Submission Review the admin chooses 100%, 75% or 50% when more than one person or team took the challenge on (`crewSize` in `lib/crew.ts`); someone alone on it gets 100%. The order of approval plays no part. An urgent challenge adds 100 points on top (`URGENT_BONUS`, in `backend/src/lib/points.ts` and mirrored in `lib/format.ts`): the share never reduces it, `points_awarded` includes it, and `challenges.points` does not. The admin side is `pages/admin/AllChallenges.tsx` with `components/admin/` (`ChallengeDetails`, `EditChallenge`); `lib/crew.ts` works out who is working, in review or finished from picks and submissions.

Animation uses `motion` (`motion/react`). `components/smoothui.tsx` holds the pieces adapted from SmoothUI and the shared `SPRING`; keep its licence line. `MotionConfig reducedMotion="user"` in `App.tsx` covers people who ask for less movement.

### Icons

Pixel icons from the `pixelarticons` package (MIT), wrapped in `components/icons.tsx` under the names the app uses (`Trophy`, `Challenges`, `Warning`...). Import from there, never from the package, e.g. `import { Trophy } from '../components/icons'`. They are drawn on a 24px grid and always show at 24px (or 48px), so there is no `size` to pick. To add one, import its per-icon file (`pixelarticons/react/<Name>.js`) in `icons.tsx` and wrap it with `px`.
