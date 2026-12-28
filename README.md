# EarthCare (EcoMap)

A mobile app for reporting environmental pollution on a map, organising cleanups and rewarding verified contributions. Built with Expo / React Native (Android, iOS, web) and Supabase. Photos are checked with Google Gemini.

## Features
- Report pollution with a live camera photo and GPS location (no gallery uploads)
- AI photo check: is it pollution, category, severity, hazard
- Map of reports, duplicate detection, cleanups verified with an "after" photo
- EcoPuan points, leaderboard, "My World" island, in-app assistant
- Moderation and municipality screens; push notifications
- 8 languages: Turkish, English, German, French, Spanish, Italian, Russian, Arabic

## Requirements
- Node.js 22, npm
- A Supabase project (and the Supabase CLI for deployment)
- A Gemini API key (https://aistudio.google.com/apikey)

## Setup
```bash
git clone https://github.com/yade-arch/ecomap && cd ecomap
npm ci
cp .env.example .env      # fill in the Supabase URL and publishable key
```

### Backend
```bash
supabase link --project-ref YOUR-PROJECT-REF
supabase db push
supabase secrets set GEMINI_API_KEY=your-key
supabase functions deploy ecomap-api assistant push-notify
```
Never commit secret keys. Only the two `EXPO_PUBLIC_` values belong in the app.
Android push notifications also need a Firebase `google-services.json` (not in the repository) and an FCM key in Expo.

## Run
```bash
npm start          # Expo dev server
npm run web        # browser
npm run android    # Android
```

## Tests
```bash
npm run test:db                # database rules (runs locally with PGlite)
node --test tests/*.test.mjs   # app logic
```

## External services
| Service | Used for |
|---|---|
| Supabase | Authentication, database, photo storage, server functions |
| Google Gemini API | Photo checks, assistant answers |
| OpenStreetMap | Map tiles |
| Expo / Firebase Cloud Messaging | Builds, push notifications |

If Gemini is unavailable (for example the free quota is used up), the app keeps working: reports are stored for moderator review and the assistant falls back to built-in answers.

## Demo walkthrough
1. Sign up and sign in.
2. Tap "Report", take a photo of litter, confirm the location, send.
3. Open the map and select the new report.
4. From a second account, join the cleanup and submit an "after" photo.
5. A moderator reviews pending items; points appear in EcoPuan.
6. Show "My World" and ask the assistant a question.
