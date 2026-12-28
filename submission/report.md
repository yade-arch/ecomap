# EarthCare: Technical Report

[Author name] · Version 22 · December 2026

## 1. Problem
Litter and illegal dumping are often seen but not recorded. A passer-by has no quick way to show where the problem is, volunteers do not know where to go, and nobody can check that a cleanup happened. Reward schemes without verification invite fake reports.

## 2. Users
- **Residents** report pollution.
- **Volunteers** find reports and clean them up.
- **Moderators** review uncertain or flagged content.
- **Municipality staff** follow reports for their city and export them.

## 3. Solution
A user photographs pollution with the in-app camera. The app attaches the location, an AI model checks the photo, and the report appears on a shared map. A volunteer cleans the site and submits an "after" photo taken nearby. Verified actions earn points.

## 4. Architecture
![Architecture](architecture.svg)

The client is an Expo / React Native app (Android, iOS, web) using Expo Router and TypeScript. The backend is Supabase: authentication, Postgres, file storage and three Deno server functions. The app never calls the AI model directly and never sets points; it uploads a photo and calls a server function, which asks the model and passes the answer to database functions that decide status and points. API secrets stay on the server.

## 5. User interface
- Bottom tabs for the map, EcoPuan, My World, leaderboard and profile.
- Reporting is a short flow: photo, location, send. The photo is checked right after capture, so the user can retake it.
- Light and dark mode; 8 languages (tr, en, de, fr, es, it, ru, ar).
- "My World": a floating island that grows as the user contributes.
- An assistant answers questions about the app and the environment.

[Add 4 to 6 screenshots from the real app here.]

## 6. Database
| Group | Main tables |
|---|---|
| People and roles | profiles, user_roles, staff_roles, user_bans, user_blocks |
| Reports and cleanups | pollution_reports, pollution_photos, report_status_history, cleanup_participants, cleanup_submissions, photo_checks |
| Points and rewards | points_transactions, rewards, reward_redemptions |
| Game | user_worlds, world_wallets, world_shop_items, user_world_items |
| Communication | report_chat_rooms, chat_messages, notifications, push_tokens, content_reports |

Row Level Security limits what each user can read or change. `points_transactions` is the source of truth for points, and unique indexes allow at most one reward per person per report and action.

## 7. AI verification
The model returns a fixed JSON structure. The server does not trust it: every field is converted to an expected type and range, and the prompt states that text inside a photo is never an instruction.

| Rule | Value |
|---|---|
| Minimum confidence | 0.50 |
| Automatic report acceptance | 0.80 |
| Automatic cleanup verification | 0.85 |
| Duplicate radius | 25 m |
| Maximum cleanup distance | 300 m |
| Daily limits per user | 20 reports, 20 cleanups, 60 photo checks |

Three Gemini models are tried in order (3.5 Flash-Lite, 3.8 Flash, 3.6 Flash), with time limits of 7 seconds per attempt and 9 seconds in total. If none answers, the report is kept for a moderator and earns no points until reviewed. Cleaning your own report also requires review.

## 8. Privacy and safety
Camera and location are used only while the app is open. Photos come only from the in-app camera. Users can report and block others and delete their account. Hazardous findings are flagged to protect volunteers. See the Privacy and Permission Statement.

## 9. Testing
- Database rule tests (`npm run test:db`): **204 passed, 0 failed**, run locally on 28 December 2026.
- App logic tests (`node --test tests/*.test.mjs`): **30 passed, 0 failed**, same date.
- Known issues: the `test:world` script does not run on Node 22 (it passes a folder instead of files), and `npm run typecheck` on a fresh clone reports missing style type declarations.
- [Add real device testing: phone models, who tried it, what they said.]

## 10. Results
Implemented: reporting, AI check, map, cleanup verification, points, moderation, municipality view, notifications and the island game. On 28 December 2026 the pilot database held 16 accounts and 15 reports. This is early test data and does not show real-world impact.

## 11. Scaling and business potential
- **Customers:** municipalities (dashboard and export), schools and NGOs (cleanup campaigns), companies (sponsored volunteering). These are proposals, not existing partnerships.
- **Technical scaling:** the AI provider sits behind one interface and can be replaced. The free Gemini quota is the first limit; wider use needs a paid tier, which also changes how Google may use the content.
- **Trust:** more moderators and automatic reputation checks will be needed as volume grows.

## 12. Future work
User testing with a school or neighbourhood group, a municipality pilot, offline report queue, automatic face blurring, and accessibility review.
