# EarthCare

A mobile app for reporting environmental pollution, organising clean-ups and seeing the result on a map.
The repository folder and backend project are named `ecomap`; the app is **EarthCare** (`com.earthcare.app`).

## The problem and the users

People see litter and pollution, but often have no time to stop and clean it up. With EarthCare they can still
help: take a photo, and the place is put on the map so that others can act. The second problem is motivation:
EarthCare rewards contributions and aims to build a bridge between people and nature.

Our goal for the next stage is to work with municipalities, so that points can be exchanged for real benefits.

EarthCare is for residents, volunteers, moderators and municipalities.

## What the app does

1. **See and snap:** someone sees pollution and takes a photo inside the app. The location is added.
2. **Report:** the user chooses the type and severity of the problem.
3. **Instant AI check:** Google Gemini checks the photo and answers within seconds. If the AI cannot check it,
   a moderator reviews the report.
4. **Earn and clean:** the reporter earns EcoPoints. Other users can go and clean the place, prove it with an
   "after" photo and earn points too.
5. **Stay motivated:** a leaderboard, badges and points encourage people to keep helping. Our goal is to turn
   points into real-life benefits together with municipalities, for example at Halk Cafe.

Also in the app:

- **Map** of reports.
- **Moderation and municipality screens** to review reports and follow them up.
- **Eco-mobility:** bike rides and step counting (step counting is not available on Android).
- **My World:** a small island that grows with the user's contributions.
- **Tea or coffee for 50 EcoPuan:** after a confirmation, a signed single-use QR code opens for 90 seconds and is read
  by municipality staff in the app. At most 15 codes per calendar month; the municipality panel has a usage report.
- In-app and push notifications.
- **Languages:** the main screens are available in Turkish, English, German, French, Spanish, Italian, Russian
  and Arabic.

## Architecture

![EarthCare system architecture](docs/architecture.png)

Design choices:

- The phone never calls the AI and never holds the AI key; only server functions do.
- The database decides report status and points, so the app cannot award itself points.
- Environmental pollution reports go through `ecomap-api` and the AI. Other issue types are saved directly
  by a database function (`submit_issue`).
- Photos are resized to at most 1024 px before upload to save mobile data.
- If no AI model answers, the app keeps working and the report is reviewed by a person.

### Pollution report flow

```mermaid
sequenceDiagram
  participant App
  participant Storage
  participant API as ecomap-api
  participant AI as Gemini
  participant DB
  App->>Storage: upload photo
  App->>API: check_photo
  API->>Storage: read photo
  API->>AI: analyse
  AI-->>API: pollution? severity?
  API-->>App: result shown under the photo
  App->>API: submit_report (photo, location, description)
  API->>DB: decide: publish, review, refuse or ask severity
  DB-->>API: status
  API-->>App: status
```

## Technology

| Layer | Used |
|---|---|
| App | Expo SDK 58, React Native, TypeScript, Expo Router |
| Backend | Supabase: Auth, Postgres, Storage, Realtime, Edge Functions (Deno) |
| AI | Google Gemini (REST), with a list of fallback models |
| Build | EAS Build (Android app bundle) |

## Folder structure

| Path | Contents |
|---|---|
| `src/app` | Screens (Expo Router) |
| `src/earthcare`, `src/ui` | Features and interface components |
| `src/lib` | Supabase client, report flow, photo handling |
| `src/i18n` | Translations |
| `supabase/migrations` | Database schema, rules and functions |
| `supabase/functions` | `ecomap-api`, `assistant`, `push-notify` |
| `tests`, `supabase/tests` | Automated tests |

## Install and run

Requirements: Node.js, npm, and an Android or iOS phone (Expo Go or a development build) or a browser.

```bash
npm install
npm start          # then scan the QR code, or press "w" for the web version
```

The app connects to the Supabase project set in `src/lib/config.ts`. That key is a public (anon) key;
access is limited by database row level security.

### Using your own backend

1. Create a Supabase project and apply `supabase/migrations` in order.
2. Deploy the three functions in `supabase/functions` (`push-notify` with `verify_jwt = false`).
3. Set the function secrets `GEMINI_API_KEY` and, optionally, `GEMINI_MODEL`.
4. Put your project URL and publishable key in `src/lib/config.ts`.
5. For Android push notifications, add your own `google-services.json` and make a build.

## Tests

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint
npm run test:world    # unit tests
npm run test:db       # database rules, on an in-memory Postgres
```

Last run while writing this file: type check without errors, 31 of 31 unit tests and 242 of 242 database
checks passed. Automated tests do not replace testing on a real phone.

### Problems found during testing and fixed

| Problem | Now |
|---|---|
| Push notifications did not arrive on the phone | They arrive |
| The duration of a bike ride was not shown | Duration, distance and estimated points are shown |
| A photo could not be reported at the same spot again | It can |
| The AI photo check did not work | A new API key and a faster model order fixed it |
| The e-mail confirmation link led to an unreachable page | A "confirmed, open the app" page is shown |
| A yellow star covered the "cleaned" label on phones | The label is visible |

## External services and limits

Supabase, Google Gemini, Expo/EAS, Firebase Cloud Messaging and OpenStreetMap tiles. Free tiers have usage
limits, and AI models can be temporarily unavailable.

## Permissions and data

| Permission | Why |
|---|---|
| Camera | Photos of pollution and of cleaned areas. The gallery is not used, to reduce fake reports. |
| Location (while the app is open) | Place reports on the map. No background tracking. |
| Motion (where supported) | Count steps for eco-mobility points. |
| Notifications | Updates about reports. |

Stored on the server: account and profile data, report photos, report location, points and messages, and a
push token when notifications are on. Photos sent for checking are processed by Google Gemini.

## AI assistance and third-party components

Generative AI (Claude, Anthropic) was used heavily as a development tool for writing and fixing code,
translations and release work. Commits made with its help carry a `Co-Authored-By: Claude` line.
The app itself uses Google Gemini for photo checks and the assistant.
The project started from the Expo template and uses the open-source libraries listed in `package.json`.

**The team's own contribution:** the team wrote the initial code and then used generative AI to improve and
extend it.
