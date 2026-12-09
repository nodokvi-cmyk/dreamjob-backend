# FRONTEND.md

API contract for the GetDreamJob frontend. The backend is built in steps: build only what is listed here. When the backend adds routes, this file is updated first. Types in the frontend are hand-written from this file, not generated.

**Backend status (2026-11-21): finished.** The backend is complete, reviewed many times (every finding fixed or decided) and fully tested (528 API checks, 20 unit tests, live Stripe payments, all 11 real emails, Google sign-in by hand). This file is the final contract: build the frontend against it as it stands. Changes since 2026-11-17 that a screen may need, each described in its section below:
- **Companies page (2026-11-22).** New public `GET /companies/public` (list of approved companies with search, `openVacancies`, paging; section "Public company list"): replace the "For companies" nav page with a "Companies" page next to Vacancies. `GET /companies/:id/profile` now carries `openVacancies`. `GET /vacancies` takes an optional `companyId` (company page preview of 3 latest plus a "See all vacancies" link with a company chip).
- **Home page latest vacancies (2026-11-22).** New public `GET /vacancies/latest`: no query, no token, no paging. Answers `{ items }` with the 5 most recently approved (first approval) published, non-expired vacancies as the same light cards as `GET /vacancies`, but anonymous for everyone (`myApplication` always `null`, `isBookmarked` always `false`, so never use it where those matter). No `total`, so it is cheaper than `GET /vacancies?take=5`. The response is cached on Vercel's edge for 60 seconds (`s-maxage=60`, plus 5 minutes of stale-while-revalidate), the same for every visitor, so a newly approved vacancy can take up to a minute to show on the home page.
- **Past vacancies of a company (2026-11-22).** `GET /vacancies?companyId=<id>&period=past` lists that company's expired and closed vacancies (section "Vacancies", the `companyId` paragraph). It is the only way to see them in a list, and it needs `companyId`: the general search never shows past vacancies.
- **Applicant numbers (2026-11-22).** The company's own vacancy cards (`GET /vacancies/mine`) and its own `GET /vacancies/:id` now carry `applicantCount` and `newApplicants` (section "Vacancies", the `mine` paragraph, with a suggested UI): a count on the Applicants button, a highlighted "N new" badge hidden at 0, and a "New" mark on `submitted` rows of the applicant list.
- **Company list sorts (2026-11-22).** `GET /companies/public?sort=` now takes `vacancies` (default), `fewest`, `rating`, `newest`, `oldest` (section "Public company list"). `rating` is "Top rated": 5 or more ratings first, then 1 to 4, then unrated, each by the shown average (one decimal, since 2026-11-24), then count, then older registration first. Show the list as returned.
- **Company ratings (2026-11-22).** Job seekers (role `user` only) rate approved companies from 1 to 5 stars, one rating per user and company, changeable and removable (section "Company ratings"). Vacancy cards and the vacancy detail carry `rating`, company list cards carry `rating`, new public `GET /companies/top-rated` for the home page, and `GET /companies/:id/profile` now reads an optional token and carries `rating`, `ratingCount`, `myRating`. Cards and the home page show stars only; the number of ratings is shown on the company profile only.
- **Posted date and rating order (2026-11-24).** Every vacancy card and `GET /vacancies/:id` now carry `firstPublishedAt` (the first approval time, missing on a vacancy that was never approved). Show it as the "posted" date on the vacancy page, cards and the JSON-LD `datePosted`, never `createdAt` (that is when the draft was made, often days before approval, while the lists are ordered by approval). The top 5 and the `rating` sort now order by the rating as shown (one decimal), so two companies both showing 4.5 are ordered by more ratings first. A deleted account's token on `PUT /companies/:id/rating` answers 401 (corrected 2026-12-02; see Auth).
- **Fixed job categories and home category cards (2026-11-26).** `category` on vacancies and publications is now one of 34 fixed names (section "Vacancies", "Job categories"; the list was revised on 2026-11-26 from a first draft of 26, so use the 34 below); anything else answers 400 on create, edit and every `category` filter. There is no "Other". New public `GET /vacancies/categories/top` returns the 7 categories with the most open vacancies for the home page cards.
- **Salary filter needs a currency (2026-11-29).** Salary filters and the salary sort compare amounts as they are, without converting currencies, so 3000 GEL and 3000 USD look equal. Whenever `salaryMin`, `salaryMax` or `sort=salary`/`-salary` is sent (vacancy filter bar and publication board), send `currency` too: the currency picker has no "Any" while a pay amount is typed or a salary sort is chosen (preselect USD); results then show only that currency. Also new (2026-11-29): `PATCH /vacancies/:id/approve` answers 400 `Company is not approved` for a revoked company, `DELETE /vacancies/:id` can answer 409 `Vacancy changed, try again`, and closing a vacancy cancels its open extension checkout (section "Vacancies", routes table).
- Sign-in tab from the address: company-only pages send signed-out visitors to `/sign-in?account=company&next=…` (section "Auth flow", new rule).
- `POST /vacancies/:id/submit` and `/extend` answer HTTP **200** (they answered 201 before); branch on `status` (`done` / `paymentRequired`) as before. 409 `Payment is being processed, try again in a moment` exists on both. Pressing Submit or Extend after paying applies that payment and answers `done`; a new checkout is never opened for a payment that already went through; a credit is spent first when one is available, so the 503 `Payment provider unavailable, try again in a moment` comes only when a new checkout would be needed and Stripe cannot be reached to check the stored one.
- `PATCH /users/:id/password` and `/companies/:id/password`: new 409 `Password changed, try again` (another tab changed it at the same moment), 404 when the account was deleted.
- The password-setup lock: 403 `code: 'PASSWORD_SETUP_REQUIRED'` on every login route except `GET /auth/me` and the two password routes; the five public routes treat a locked account as signed out.
- The profile CV upload is limited to 2 MB (413 above), like every other PDF.
- Invitation status `cancelled` (company side only, since 2026-11-18): cancelling keeps the row as `cancelled`, so invitation responses, the sent list, board cards, publication detail and chat cards can all carry `status`/`invitation: 'cancelled'`; every type and response check must accept it. Board cards and the publication detail carry `canInvite` (show the Invite button from it, "Invite again" when the pair already has a send), the detail also `invitedVacancyId` (`null` when the invitation is accepted but its vacancy was deleted); invitations carry `sends` (1 or 2). Invitation write responses (accept, decline, cancel, invite) always carry the vacancy id, even when that vacancy was deleted; only the lists (`sent`, `mine`) send `vacancy: null` for a deleted vacancy, so link to a vacancy from a list item, never from a write response.
- Invitations: a company can invite one publication at most twice in total; after a decline only with a different vacancy (409 `This invitation was declined, choose a different vacancy`), a third invite is 409 `A publication can be invited at most 2 times`. Deleting a vacancy keeps its declined, cancelled and accepted invitations (`vacancy: null`, `applicationId: null`) and turns open ones `cancelled`.
- `POST /auth/users/google` and `/auth/companies/google`: 401 `Google sign-in failed` also for a Google email over 128 characters.
- **Edit forms may send the whole form (2026-11-21).** On `PATCH /vacancies/:id` and `PATCH /publications/:id` a field counts as edited only when its value differs from the stored one. A save with identical values changes nothing (the status stays `published`, nothing goes back to review) and answers the item as it is. Lists are compared item by item in order. A real change still sends a published or rejected item back to `pending` (see each section), so keep the "needs a new review" note before saving.
- **Optional fields: omit them, never send `null`.** A `null` on an optional field is ignored on every create, sign-up and edit route (the stored value or the default stays), with these exceptions where `null` clears on purpose: `salaryMin` and `salaryMax` on vacancies and publications, `experienceYears` on publications, `director` on a company. `''` clears `phone`, company `location` and company `website`. `deadline: null` on a vacancy edit is ignored (a vacancy always keeps its deadline). `director` on a company edit is replaced as a whole: send `{ fullName, phone? }`, and leaving `phone` out (or sending `phone: null`) removes the stored director phone, which then reads `''`; `null` removes the director.
- Images (avatar, company logo, vacancy photos) are also limited to 20 megapixels (for example 5000 × 4000): a larger picture answers 400 `Invalid image file`, even when the file is under 4 MB. Show the same message as for a broken image file.
- Every list's `page` query is at most 100000 (400 above that). Normal paging never gets near it.
- `PATCH /users/:id/contact-visibility`: only real `true` or `false` values count; a body with no real value (empty, or only `null`) answers 400 `Send isEmailPublic, isPhonePublic or both`.
- **Phone numbers (2026-12-02):** user `phone`, company `phone` and director `phone` take 6 to 20 characters of digits, spaces, `(`, `)`, `-` and one leading `+`, and must contain at least 6 digits (`------` or `+ ( )` answer 400 `phone must be a valid phone number with at least 6 digits`); `''` still clears. The form pattern in `src/lib/form.ts` must also require 6 digits, for example `(?=(?:\D*\d){6})\+?[\d\s\(\)\-]{6,20}`.
- `PATCH /companies/:id/approve { updatedAt? }` (2026-12-02): send the `updatedAt` the admin's screen shows; 409 `Company changed, try again` when the company edited its profile since then (reload and show the new version). Section "Companies".
- `PATCH /companies/:id/approve` (admin) also answers 400 `Company email is not verified` for an unverified company; the admin list cannot normally contain one with a complete profile, so no extra screen is needed.

**Backend status (2026-11-17):** every feature is built and pushed: accounts, vacancies with the light cards, billing, applications, notifications, bookmarks, publications, invitations and the chatbot. This file was checked against the code on 2026-11-17 (routes, roles, bodies, limits, response fields, error messages). Only the "Not built yet" list at the end is missing. The frontend `CLAUDE.md` line "Not in the backend yet: applications, saved jobs, payments, chatbot" is outdated: everything is built, including the chatbot (section "Chatbot"). Build every screen this file describes that the frontend does not have yet, and update existing screens to the current response shapes (several sections below are marked as breaking changes).

## Brand

The site name shown to people is **GetDreamJob** (domain `getdreamjob.vercel.app`). Use it in the logo, page titles, meta tags, headings, footer, copy and emails. The word "DreamJob" must not appear anywhere visible on the site. Folder, repo and package names may keep `dreamjob`.

**One design identity (added 2026-11-17).** The frontend `DESIGN.md` is the single source of the brand for everything people see, the site and the backend's emails alike: colours, fonts, logo, radii, button style and tone. The backend emails copy its tokens (enamel header with the station-mark logo and the scarlet "Get" wordmark, 4px scarlet rule, porcelain ground, white card, uppercase condensed headings, scarlet primary button with an arrow, enamel footer "GetDreamJob · Jobs in Georgia"). So keep `DESIGN.md` current: any change to a colour, font, logo or component style goes into `DESIGN.md` in the same change, and never style the site with values that are not in it. The email logo is a PNG of `src/app/icon.svg` at `brand/logo-v1.png` on CloudFront; if the logo changes, update `DESIGN.md` and the backend uploads a new version.

Visible occurrences found in the frontend `src/` on 2026-11-04 (change each to GetDreamJob): `services/api.ts:33`, `app/vacancies/[id]/page.tsx:45` and `:68`, `components/vacancies/ListStates.tsx:83`, `app/layout.tsx:47-48` (title default and template), `app/not-found.tsx:18`, `app/page.tsx:182`, `app/(auth)/sign-in/SignInScreen.tsx:58`, `app/profile/CvPanel.tsx:17`, `app/profile/ProfileScreen.tsx:260`, `components/layout/SiteHeader.tsx:59` (aria-label), `components/layout/SiteFooter.tsx:43` and `:71`, `components/layout/StationMark.tsx:22` (the logo text). Also check the logo SVG, favicon, Open Graph image and `metadataBase`. The `dreamjob.*` keys in `lib/authDraft.ts` are storage keys, not visible: leave them.

## Base

- Backend: `https://dreamjob-backend.vercel.app` (local `http://localhost:3000`). Frontend env `NEXT_PUBLIC_API_URL` or `VITE_API_URL`.
- Auth: `Authorization: Bearer <token>`. Token from sign-in, verify-email or Google, kept in `localStorage['token']`, valid 1 hour. A token of a deleted account, or one whose role changed, answers 401 on every route that needs a login (2026-12-01), except `GET /auth/me` and the two password routes, which answer 404 for a deleted account.
- One `services/api.ts` wrapper adds the header and throws `Error(message)` on non-2xx. Error body: `{ statusCode, message, error }`; `message` can be a string or a string array (validation). Length limits of saved texts count like JavaScript `.length` and the HTML `maxLength` (an emoji counts as 2, 2026-12-01). Names may not contain GetDreamJob in any spelling (spaces, dashes, dots and case ignored, so `Get Dream Job` and `getdreamjob.com` count): user `firstName` and `lastName`, `companyName` and director `fullName`, on sign-up and on profile edits, answer 400 `<field> must not contain GetDreamJob` (2026-12-02). A Google name like that is replaced: the next filled one of Google first name, full name and the email's part before `@`, else `User`; such a last name becomes empty.
- One service module per backend resource. Global state in contexts (`AuthContext`). Gate pages with `ProtectedRoute` and `AdminRoute`.
- Rate limit: 429 `Too Many Requests` (30 per minute per IP, 5 per minute on sensitive routes, 20 per minute on the applicant status change, 10 per minute on file uploads: avatar, CV, logo, vacancy photos and create, publication CV and cover letter). Show a calm "try again in a minute". Sign-up, resend-code, forgot-password and the three email change routes that send a code (`request`, `confirm-current`, `resend-new`), users and companies together, also allow 30 requests a day per IP: 429 `Too many requests today, try again tomorrow`, show that message as it is; the day ends at midnight UTC (2026-12-01).
- Lists return `{ items, total, page, take }`. Query `page` (default 1, max 100000; above that 400), `take` (default 10, max 30).
- Roles in the token: `user`, `admin`, `company`. `GET /auth/me` tells which one you are.
- **Salary display (decided 2026-11-15):** one shared component for vacancies and publications, on every card, detail page, list and board. `salaryMin` and `salaryMax` are each `null` when not set and independent of each other:
  - both `null`: show "Negotiable" (neutral, muted text, never "0" or a dash);
  - only `salaryMin`: "From 1,500 USD"; only `salaryMax`: "Up to 2,000 USD";
  - both: "1,000 - 2,000 USD".
  Use `currency` for the code (or its symbol) and thousands separators. On the filter side, a salary filter leaves out items that show "Negotiable".
- **Pictures (decided 2026-11-13):** `avatarUrl` (users) and `logoUrl` (companies) are `''` when nothing is uploaded. Two rules:
  - **Vacancy cards and the vacancy details page** (main list, home latest block, bookmarks, the vacancy part of "My applications", admin list): show the company logo small only when `logoUrl` is not `''`. When it is `''`, show no logo and no placeholder, so that card is a bit thinner.
  - **Everywhere else** (header avatar, user profile and public profile, company profile and public company page, applicant list, company dashboard): when `avatarUrl` or `logoUrl` is `''`, show a default picture: a grey square with a centered icon, a person for users and a company icon (briefcase or building) for companies. Build it as a small component with the existing lucide icons and the theme's muted colors (it follows dark mode); never upload default images and never use initials.

## Auth flow (users under `/auth/users/...`, companies under `/auth/companies/...`, same shapes)

| Route | Body | Result |
| --- | --- | --- |
| `POST sign-up` | user: `firstName`, `lastName`, `email`, `birthDate`, `phone?`; company: `companyName`, `email`, `description`, `phone?`, `location?`, `website?`, `operatingCities?`, `director?` | message, code emailed. No password yet |
| `POST verify-email` | `email`, `code` | `{ token }` |
| `POST resend-code` | `email` | generic message |
| `POST sign-in` | `email`, `password` | `{ token }`, generic 401 on any failure |
| `POST forgot-password` | `email` | generic message |
| `POST reset-password` | `email`, `code`, `newPassword`, `confirmNewPassword` | `{ message }`, then sign in |
| `POST google` | `idToken` | `{ token }`; 401 `Google sign-in failed` when Google rejects the token, the email is not verified by Google, or the email is longer than 128 characters; 409 `Email is already in use` when the email belongs to an account of the other type (a company email on the users route, or the reverse); 503 `Google sign-in is unavailable, try again in a moment` when the backend cannot reach Google (2026-12-01) |
| `GET /auth/me` | none | the account, plus `passwordSetupRequired`; companies also `isProfileComplete` |

- **Visitor IP on the two Google calls (`POST /auth/users/google`, `POST /auth/companies/google`):** these are made by the Next server, so the backend sees only the frontend's IP and all visitors would share one 20/min limit. On these two calls only, the Next server must send two extra headers: `X-Visitor-IP` (the visitor's IP, taken from the incoming request's `x-forwarded-for` first value) and `X-Frontend-Secret` (the value of the server-only env `FRONTEND_SHARED_SECRET`, never `NEXT_PUBLIC_`, never sent to the browser). The backend counts the limit per `X-Visitor-IP` only when the secret matches and the IP is valid; otherwise it uses the caller's IP, so a missing header still works but shares one limit. Apart from the public page reads below, every other call needs no change.
- **Public page reads made by the Next server (2026-11-30):** `GET /vacancies`, `GET /vacancies/:id`, `GET /companies/public`, `GET /companies/:id/profile` and `GET /users/:id/profile` (since 2026-12-02: the profile page title and `/og/user/:id`) without a token are called by the Next server (pages, metadata, OG images, sitemap), so all anonymous visitors share the server's IP and its 30 a minute limit, and a busy minute gives 429 ("This vacancy didn't load"). On these server-side calls send `X-Frontend-Secret` (server-only env `FRONTEND_SHARED_SECRET`, never `NEXT_PUBLIC_`, never in browser code); no `X-Visitor-IP`, the cached functions cannot read it. With a matching secret the limit is 300 a minute per route and server IP instead of 30; a missing or wrong secret keeps 30. Calls made from the browser (with the visitor's token) must not send it: they already count per visitor.

- Sign-up returns 409 with `code: 'EMAIL_NOT_VERIFIED'` when the email waits for verification: go to the verify page, call `resend-code` on arrival if no code was just sent.
- After verify-email, keep the person on a set-password step while `passwordSetupRequired` is true: `PATCH /users/:id/password` or `/companies/:id/password` with `newPassword`, `confirmNewPassword` (no `currentPassword` for a first password). The backend enforces this too: while `passwordSetupRequired` is true, every route that needs a login except `GET /auth/me` and those two password routes answers 403 with `code: 'PASSWORD_SETUP_REQUIRED'`. Google accounts are never locked. Treat that code like `passwordSetupRequired`: send the person to the set-password step. Routes that also work without a login (`GET /vacancies`, `GET /vacancies/:id`, `GET /users/:id/profile`, `GET /companies/:id/profile`, `POST /chat`) never answer 403 for this: a locked account gets exactly what a signed-out visitor gets there (no `myApplication`, no own drafts, no board search in the chat, a profile without contact details, no `myRating`) until it sets a password.
- Password: 8 to 64 chars, upper, lower, digit, symbol, printable ASCII only. Always two fields. Sign-in does not reveal the rules.
- `PATCH /users/:id/password` and `/companies/:id/password` can also answer 409 `Password changed, try again` when the password was changed (or first set) in another tab at the same moment: show the message and reload `GET /auth/me`, since `passwordSetupRequired` may have changed. 404 means the account was deleted.
- Copy on the sign-up "Your route" panel: the password step must say the person sets it after verifying the email, for example "Once your email is verified, you choose your password." Never imply a password is asked at sign-up, and keep the same wording on both account types.
- Every code screen: 60 second countdown on resend (on `resend-code` and `forgot-password`, resends during the cooldown are skipped silently and still look like success; on the email change, `request` and `resend-new` answer 429 `Wait N seconds before requesting another code` and nothing is sent, so show that message as it is), and the line "Use the newest code we sent you". Code lifetime 10 minutes, 5 wrong tries kill the code (401, request a new one).
- **Sign-in tab from the address (added 2026-11-21).** The sign-in page picks its Job seeker / Company tab from `?account=`. When a signed-out visitor opens a **company-only** page (`/dashboard` and everything under it, `/company/…`, `/board`), send them to `/sign-in?account=company&next=<that path>`, so the Company tab is already selected; job-seeker pages keep the default tab. The backend's company emails link to `/dashboard` (company approved, approval revoked), so today a company coming from an email lands on the Job seeker tab and must switch by hand. Apply the same to every other redirect into sign-in that knows the account type (for example a company "Post a vacancy" button).
- Resend buttons: verify email `resend-code`; reset password `forgot-password`; email change step 1 `email-change/request`; email change step 2 `email-change/resend-new`. "Forgot password" link on sign-in and profile.
- Google users: no `birthDate`, `lastName` may be empty, `age` may be missing. A new Google company has empty `companyName` and `description`: show "Complete your company profile" while `isProfileComplete` is false, saved with `PATCH /companies/:id`.

## Email change (authenticated, `/auth/users/email-change/...` or `/auth/companies/email-change/...`)

`request { newEmail }` (code to the current email) then `confirm-current { code }` (code to the new email) then `confirm-new { code }`. `resend-new` has no body. Other answers: 400 `New email must be different from the current email` (`request`), 400 `No email change is waiting for a code` (`resend-new`), 401 `Invalid or expired verification code` (`confirm-current`, `confirm-new`), 409 `Email is already in use` when another account, user or company, has the new email (all four routes), 429 `Wait N seconds before requesting another code` during the 60 second cooldown (`request`, `resend-new`): no code was sent and the new address of that `request` was not stored. `confirm-current` and `resend-new` answer 409 `Email change was updated, try again` when the change was restarted or its code replaced by another request at the same moment (2026-12-01): show the message and let the person start the change again. Login email changes only at the last step, which also disconnects the Google account (2026-12-01): call `GET /auth/me` again after `confirm-new`, and when `passwordSetupRequired` is now true go to the set-password step (the account only used Google before). Admins are stored as users, so they change their email with the same `/auth/users/email-change/...` routes (offer it on the admin's profile too).

## Users (`/users`)

- `GET /users` admin, paginated. `GET /users/:id` self or admin. `PATCH /users/:id` self only. `DELETE /users/:id` self or admin.
- Response fields: `_id`, `firstName`, `lastName`, `birthDate?`, `age?`, `email`, `googleId?`, `phone`, `role`, `isVerified`, `isCvPublic`, `isProfilePublic`, `isEmailPublic`, `isPhonePublic`, `createdAt`, `updatedAt`, `avatarUrl`, `hasCv`. `id` (the same value as `_id`, a string) and `__v` are also present; use `_id` and ignore `__v`. Secrets and S3 keys are never returned. Handle a missing `age`. `phone: ''` clears the phone. A `null` value on any field is ignored (that field stays as it is). An empty `firstName`, `lastName` or `birthDate` (`''`) answers 400; only `phone` can be cleared.
- Removed (2026-11-13): `appliedVacancies` is no longer in the user response. Drop it from the user type (`types.ts`) and the user parser (`services/users.service.ts`). Applied vacancies come only from `GET /applications/mine` and `myApplication` on vacancies.
- Files, one per request: `PATCH|DELETE /users/:id/avatar` (multipart field `avatar`, JPEG/PNG/WebP, max 4 MB and 20 megapixels), `PATCH|DELETE /users/:id/cv` (field `cv`, PDF only, max 2 MB like every PDF on the site; over 2 MB gives 413; every CV upload, a replace included, and every CV delete turn `isCvPublic` off (since 2026-12-02), so a new CV always starts private until the user switches it on again: after an upload show the switch off and tell the user the new CV is private; the response already carries `isCvPublic: false`), `PATCH /users/:id/cv-visibility { isCvPublic }`, `PATCH /users/:id/contact-visibility { isEmailPublic?, isPhonePublic? }` (self; both default `false`; one switch sends only its own field, unsent fields stay as they are; an empty body gives 400), `PATCH /users/:id/profile-visibility { isProfilePublic }` (self; default `true`; does not change `isCvPublic`), `GET /users/:id/cv` returns a link valid 5 minutes (the owner always; an approved company only when `isProfilePublic` and `isCvPublic` are both true; an admin viewing their own profile counts as the owner; everyone else, other admins included, gets 404 `CV not found`).
- **Public profile:** `GET /users/:id/profile`, no login needed (send the token when you have one, so the owner is recognized). Unknown user: 404. Fields: `id`, `firstName`, `lastName`, `avatarUrl`, `isPrivate`. When `isPrivate` is true (profile switched off, viewer is not the owner) only those fields come back: show name, avatar and "This profile is private" (like a private Steam profile). Otherwise `hasCv` is present, plus `email` only when the user turned `isEmailPublic` on and `phone` (may be `''`) only when `isPhonePublic` is on (both default off; the owner always gets both). `hasCv`: `hasCv` is true for the owner whenever a CV exists, and for an approved company only when a CV exists, `isCvPublic` is on and the profile is public. Show a "View CV" button only when `hasCv` is true; it calls `GET /users/:id/cv`. The owner (a user or an admin viewing their own profile) always sees the full view, even with the profile switched off.
  - **Publications on the profile (2026-12-04):** for an approved company and for an admin, the answer also carries `publications`, at most 3 items (a user has at most 3 active ones), newest first; everyone else (signed-out visitors, other job seekers, unapproved or revoked companies, the owner, locked accounts) gets no `publications` field at all, so show no section then. It is also present when `isPrivate` is true (a private profile still shows the publications the user posted for companies, like the board does). For a company: only publications that are on the board (published, accepting invites, not expired); for an admin: every active one (`pending`, `published`, `rejected`, not expired). An approved company with nothing on the board gets `[]`: hide the section or say "No publications on the board". Item: `id`, `title`, `excerpt`, `category`, `employmentTypes`, `workModes`, `locations`, `salaryMin`, `salaryMax`, `currency`, `skills`, `experienceYears`, `hasCv`, `hasCoverLetter`, `expiresAt`, `createdAt`, `status`; for a company also `invitation` (`none`, `invited`, `accepted`, `declined`, `cancelled`) and `canInvite`, with the same rules as a board card (show "Invite" only when `canInvite` is true, otherwise the small status label), for an admin no invitation fields and no Invite button. Show them as the same cards as the board and link each to `/publications/:id` (the company detail route, the admin review route for an admin). Because the profile page's title and `/og/user/:id` are read by the Next server without a token, the publications come only from a call made with the signed-in person's token (from the browser): fetch the profile again client-side for a signed-in company or admin, and show the section from that answer.

## Companies (`/companies`)

- `GET /companies` admin. `GET /companies/public` public list of approved companies (see "Public company list"). `GET /companies/:id/profile` public (see "Public company profile"). `GET /companies/:id` self or admin (private: has email, phone, director). `PATCH /companies/:id` self. `PATCH /companies/:id/approve` and `/revoke` admin. `DELETE /companies/:id` self or admin. `PATCH /companies/:id/plan` self (see Billing).
- Response fields: `_id`, `googleId?`, `createdAt`, `updatedAt`, `companyName`, `email`, `isVerified`, `approved`, `phone`, `location`, `description`, `website`, `operatingCities`, `director?`, `logoUrl`, `isProfileComplete`, and the billing fields `plan?` (`payAsYouPublish`, `plus`, `elite`; missing until a plan is chosen), `credits`, `purchasedCredits`, `planRenewsAt?`, `planEndsAtPeriodEnd`. `id` (the same value as `_id`) and `__v` are also present; use `_id` and ignore `__v`. `GET /auth/me` returns the same for a company. `''` clears `phone`, `location`, `website`; `director: null` removes the director.
- `isProfileComplete` is true only when `companyName` and `description` are not empty and a `plan` is chosen. `PATCH /companies/:id/approve` answers 400 until then (the admin screen must show why), and 400 `Company email is not verified` for an unverified company (the admin cannot normally reach one: it has no plan). Body `{ updatedAt? }` (2026-12-02): always send the company's `updatedAt` exactly as on the row or page the admin is looking at; 409 `Company changed, try again` when the company edited its profile since then, so reload it and let the admin read the new version before approving. Without `updatedAt` there is no such check. Approving an already approved company answers 200 with it, unchanged.
- Logo: `PATCH|DELETE /companies/:id/logo` (field `logo`).
- **Deleting a company** (`DELETE /companies/:id`) also deletes its vacancies (with their photos), their applications (with the CV and cover letter copies) and bookmarks, every invitation it sent, the ratings users gave it, its notifications and its logo, and frees its email for a new account. Job seekers' publications stay. The company's Stripe billing account is closed at once: a paid plan (Plus or Elite) is cancelled (no more monthly charges, no refund for the rest of the month, unused credits are lost) and saved cards are removed. The confirm window must say so when `plan` is `plus` or `elite`. If Stripe cannot be reached the answer is 500 `Could not close the billing account, try again` and nothing is deleted; let the company retry.
- An unapproved company cannot create or edit vacancies, submit them or extend them (403). Show "Waiting for admin approval". Closing and deleting a vacancy and reading stay allowed.
- **Public company list (new, 2026-11-22):** `GET /companies/public`, no login needed, approved companies only (every approved company is listed, those with no open vacancy come last in the default sort). Query: `q` (company name, each word starts a word in the name, max 64), `location` (matches the company `location` or any of `operatingCities`, word start, max 128), `sort` (`vacancies` default: most open vacancies first, ties by name; `fewest`: fewest open vacancies first, ties by name; `newest`: latest registration first; `oldest`: earliest registration first; `rating` (2026-11-22): best rated first in three groups, companies with 5 or more ratings, then those with 1 to 4, then unrated ones last, each group by average, then number of ratings, then older registration first; finding by name is `q`, there is no name sort). Suggested labels: "Most vacancies", "Fewest vacancies", "Top rated", "Newest", "Oldest", `page` (default 1), `take` (default 10, max 30). Answer `{ items, total, page, take }`; each item: `id`, `companyName`, `logoUrl` (`''` when none), `excerpt` (short description), `location`, `operatingCities`, `openVacancies`, `rating` (number with one decimal, or `null` when nobody rated: show stars only, no count). Link each card to `/companies/:id/profile`'s page. The "For companies" nav page is no longer needed: replace it with this list ("Companies" next to "Vacancies"); "Post a vacancy" keeps going to company sign-up.
- **Public company profile:** `GET /companies/:id/profile`, no login needed. Approved companies only: a missing, unapproved or revoked company gives 404, so do not link a company name to this page unless it is approved. Fields: `id`, `openVacancies` (number of published, not expired vacancies), `companyName`, `description`, `website`, `location`, `operatingCities`, `logoUrl`, `email`, `phone`, `director` (`{ fullName, phone }` or `null`), `rating` (average with one decimal, `null` when nobody rated), `ratingCount`, `myRating` (the signed-in user's own stars 1-5, else `null`). The route reads an optional token (a missing or bad token counts as anonymous), so send it when signed in. Billing and account fields are never returned.
- **Company ratings (new, 2026-11-22):** only role `user` rates (company and admin tokens get 403; signed-out visitors 401). Show the star picker on the company profile page for signed-in users only; the average and `ratingCount` are shown only there.
  - `PUT /companies/:id/rating` body `{ stars }` (whole number 1-5, else 400) creates or changes the rating. Answers 200 `{ myRating, rating, ratingCount }` (the new totals, so no refetch is needed). 404 `Company not found` when the company is missing or not approved; 401 `Permission denied` when the caller's account was deleted (an old token, see Auth).
  - `DELETE /companies/:id/rating` removes the user's rating. Answers 200 `{ myRating: null, rating, ratingCount }`; `rating` is `null` once nobody is left. 404 `Rating not found` when the user had none.
  - Each of the two routes has its own strict limit of 5 requests a minute per IP (429 when over it).
  - `GET /companies/top-rated` (public, home page): `{ items }`, at most 5 approved companies with 5 or more ratings, best shown average first (one decimal, so ties are what the visitor sees; ties: more ratings first, then older registration). Each item: `id`, `companyName`, `logoUrl`, `rating`. Stars only, no count. It can be empty while no company has 5 ratings: keep the block visible then and show the line "No company has 5 ratings yet." in place of the list, so visitors know the block exists. Edge cached 60 s like the latest vacancies.
  - **How the rating pieces fit (the full flow).** One stored average and count per company. Where it shows: stars on cards and in the top-5 block (stars only), average plus count on the company profile only. Where it ranks: (1) `GET /companies/top-rated` lists only companies with 5 or more ratings, best average first, at most 5; (2) `GET /companies/public?sort=rating` ("Top rated") lists every approved company in three groups: 5 or more ratings first, then 1 to 4 ratings, then unrated ones last, each group by average, then number of ratings, then older registration first. The groups exist so that one 5-star vote cannot beat a company with many good ratings. The site does not need to mention the groups or show which group a company is in; it only needs to know that the order is already final and must be shown as returned. The number 5 (`MIN_RANKED_RATINGS`) is the one threshold behind both; the home block text and its empty line use it, so they must change together if it ever changes. There is no "lowest rated" sort, by decision.
  - `rating` is `null` when a company has no ratings: draw no stars then (or an empty row), never 0 stars. Draw the number as partial stars (4.3 is four full stars and a third of the fifth).

## Vacancies (`/vacancies`)

Fields: `title`, `description`, `category` (one of the 34 job categories below), `employmentType` (`full-time`, `part-time`, `internship`, `temporary`), `workMode` (`remote`, `onsite`, `hybrid`), `location` (required unless remote), `salaryMin?`, `salaryMax?` (`salaryMin` must be less than `salaryMax`, equal values answer 400; to state one fixed amount, send only `salaryMin`; the form blocks equal values with the same message as the publication form), `currency` (`USD`, `GEL`, `EUR`), `requirements` (max 20), `deadline` (in the future, at most 60 days from today), `photos` as `[{ id, url }]` (max 3), `company` (id only), `status`, `createdAt`, `firstPublishedAt?` (everyone). Owner and admin also get `isRejected`, `isInReview`, `rejectionReason`, `submittedAt?`, `freeWindowEndsAt?` and `updatedAt`. **`isInReview`** (boolean, 2026-12-08) is `true` when the vacancy was submitted and waits for a review decision, also when `status` already shows `expired`; `false` for drafts, live, rejected and closed ones. When it is `true`, show no public page link (the public page answers 404), and in the Extend window of a published-before vacancy say the free period is paused during review. **`isRejected`** (boolean, 2026-12-07) is `true` when the stored status is `rejected`, also when `status` already shows `expired`; use it, never `rejectionReason` (optional for the admin, so it can be `''`). For a never-published vacancy (`firstPublishedAt` missing) that shows `expired`: with `isRejected` true, no credit comes back on delete (it came back at the reject) and an edit turns it into a draft that must be submitted and paid again, so warn before saving; with `isRejected` false and `submittedAt` set, it expired while waiting for review, and deleting it may return the credit (a purchased credit or one-time payment always returns as a purchased credit; a plan credit returns only on a paid plan holding fewer plan credits than its monthly allowance), so write "may come back". `firstPublishedAt` and `freeWindowEndsAt` are missing until the vacancy is first approved, `submittedAt` until it is submitted.

**Job categories** (2026-11-26). `category` on vacancies and publications must be exactly one of these 34 names, spelling, casing and `&` included, sorted alphabetically (show them in this order in every dropdown): `Administration & Office`, `Agriculture & Environment`, `Architecture & Engineering`, `Arts & Culture`, `Automotive`, `Banking & Insurance`, `Beauty & Wellness`, `Construction`, `Customer Service`, `Design & Creative`, `Education & Training`, `Energy & Mining`, `Entertainment & Events`, `Finance & Accounting`, `Government`, `Healthcare & Medicine`, `Home & Family Care`, `Hospitality & Tourism`, `Human Resources`, `Information Technology`, `Languages & Translation`, `Legal`, `Logistics & Transport`, `Manufacturing & Production`, `Marketing & Advertising`, `Media & Communications`, `Nonprofit & Social Work`, `Real Estate`, `Retail`, `Sales`, `Science & Research`, `Security`, `Services & Maintenance`, `Sports & Fitness`. Any other value answers 400 on create, edit and on every `category` filter (vacancy lists, the publication board); an empty `category=` in a query counts as no filter, and spaces around a name are trimmed (2026-11-28). There is no "Other": keep the frontend list typed and identical to this one. A new category is added to the backend first, then to the frontend list with its photo.

**Home category cards** `GET /vacancies/categories/top` (public, no token, no query, no paging): `{ items: [{ category, count }] }`, at most 7, `count` descending, equal counts alphabetically by name. `count` is the number of vacancies the public `GET /vacancies` shows for that category (published, deadline in the future), so a card number always matches the list it opens. Categories with no open vacancy are never returned, so the list can be shorter than 7 or empty (hide the block or show only the "Browse all vacancies" card). Edge cached like `GET /vacancies/latest` (up to 60 s behind). Each card shows the category photo (frontend static file per category), the name and the count, and links to `/vacancies?category=<name>` (URL-encoded, the `&` becomes `%26`) with that category selected in the filter; the last card "Browse all vacancies" links to `/vacancies` with no filter.

Status values the API returns: `notSubmitted`, `pending`, `published`, `rejected`, `closed`, `expired`. `notSubmitted` and `expired` are worked out by the server; the database never stores them. `notSubmitted` means created but not yet sent for review. `expired` means the deadline has passed and the vacancy is not closed. `notSubmitted` vacancies are visible only to their owner company (admins never see them, the public gets 404).

Response ids: a vacancy uses `id` (not `_id`).

### Lists return light cards (breaking change)

`GET /vacancies`, `GET /vacancies/mine` and `GET /vacancies/admin` return light cards, not full vacancies. Every card has:

```
{ id, title, excerpt, category, employmentType, workMode, location, salaryMin, salaryMax, currency, deadline, createdAt, firstPublishedAt?, company, companyName, logoUrl, status, companyApproved }
```

`firstPublishedAt` (2026-11-24, also on `GET /vacancies/:id` for everyone) is the first approval time and is missing on a vacancy never approved (drafts and first-time pending or rejected ones, which only the owner and admins see). It is the "posted" date: show it on public cards, the vacancy page and the JSON-LD `datePosted`, never `createdAt` (draft creation). The public list and the home block are ordered by it.

(`companyName`, `logoUrl` and `companyApproved` are on every card except `GET /vacancies/mine`, where every card is the caller's own company.) The same cards and `GET /vacancies/:id` also carry the company's `rating` (average with one decimal, `null` when the company has no ratings): show it as stars only, never the count.

- `company` is the company id. `companyName` and `logoUrl` (`''` when there is no logo: show no logo and a thinner card, see "Pictures" under Base) come with it, so show the employer on every card and on the details page from these fields. Delete `useCompanyNames` and the `CompanyCard` fetch: they call `GET /companies/:id`, which is self or admin only, so visitors and users get 403. A revoked company still sends its name and logo; show the name as plain text (see `companyApproved` below).

- `excerpt`: the start of the description, at most 250 characters, cut at a word boundary and ending with `...` (the whole text when it is shorter). Cards have no `description` and no `requirements`; the details page has them.
- `salaryMin` and `salaryMax` are `null` when not set (the details page still leaves them out when not set).
- `companyApproved: false`: show the warning "This company currently has no approved status" and the company name as plain text (its public page answers 404).

Per list:
- `GET /vacancies` (public): also `myApplication` and `isBookmarked` (below). `status` is always `published`. No photos. Optional `companyId` (Mongo id, 2026-11-22) lists only that company's vacancies, with every other filter, sort and paging as usual. Company profile page: show the 3 latest with `GET /vacancies?companyId=<id>&take=3&sort=-date` and a "See all vacancies" button to the vacancies page with `companyId` set (show a removable "Company: <name>" chip; the name comes from the profile or the cards). An invalid id answers 400; an empty `companyId=` is treated as no filter. **Past vacancies (2026-11-22):** `period=past` (default `open`; an empty value counts as `open`) lists that company's finished vacancies instead: stored `published` with a deadline that has passed (`status: expired`) and `closed` ones (`status: closed`); pending, rejected and draft vacancies are never listed. It needs `companyId`, else 400 `Past vacancies need a companyId`, so the general vacancy search must never offer it. Default order when `sort` is missing: most recently ended first (the close time for a vacancy the company closed, the deadline for one that expired); an explicit `sort` works as usual; every other filter, `sort` and paging work as usual. It works for any company, also one that lost its approval, the same as the open list. Cards are the same light cards; show them as ended (muted deadline, "Closed" or "Expired"), without Apply. Each card links to the normal vacancy page, which already shows closed and expired vacancies to everybody. Suggested screen: reuse `/vacancies?companyId=<id>` with an Open / Past switch that appears only while a `companyId` is in the address (`&period=past`), reached from a "Past vacancies" link on the company profile.
- `GET /vacancies/mine` (company): no `companyApproved` (every card is the caller's own company; show one banner or icon at the top of the dashboard from `approved` on `GET /auth/me`, not a warning on each card). Also `isRejected`, `isInReview`, `rejectionReason`, `submittedAt?`, `firstPublishedAt?`, `freeWindowEndsAt?`, `updatedAt`, and `photos` as `[{ id, url }]` (kept for the delete confirm, which counts them). **Applicant numbers (2026-11-22):** every `mine` card also has `applicantCount` (visible applicants: every status except `withdrawn`, deleted-user rows left out, the same rule as the applicant list, so `rejected` counts) and `newApplicants` (the part of it still `submitted`). `GET /vacancies/:id` carries the same two numbers only when the caller is the owning company (not for admins, other companies or visitors, and never in the cached public reads). Both are `0` when nobody applied. Looking at the numbers or opening the applicant list changes nothing: an application leaves `submitted` only when the company sets a status. Suggested UI: show `applicantCount` on the Applicants button of the dashboard card and of the owner preview ("Applicants 5"), and `newApplicants` as a separate highlighted badge ("2 new") that is hidden at 0; in the applicant list, mark rows whose `status` is `submitted` as new (a "New" mark or a stronger edge) until the company sets a status.
- `GET /vacancies/admin`: also `isRejected`, `isInReview`, `rejectionReason`, `submittedAt?`, `firstPublishedAt?`, `freeWindowEndsAt?`, `updatedAt`. No photos. Admin vacancies page: default the status filter to `pending` on first load, since pending vacancies are the admin's main work; clearing the filter (no `status`) shows all submitted vacancies.

`GET /vacancies/:id` still returns the full vacancy (photos, description, requirements, `status`) and now also `companyName`, `logoUrl`, `companyApproved`, `myApplication` and `isBookmarked`. Create, update, close, submit, extend, approve, reject, photo and delete responses keep the full vacancy without these five fields.

**`myApplication` and `isBookmarked`** (on public cards, bookmark cards and the details page):
- `myApplication`: `{ id, status, canReapply, submissions }` or `null` when the user never applied. `canReapply` is true only when the application is `rejected` or `withdrawn`, it was the first submission, it is not locked, the vacancy is `published` (not expired) and the company is approved.
- `isBookmarked`: `true` or `false`.
- Real values only for a request with a user token. Anonymous visitors, companies and admins always get `null` and `false`.

**Send the token.** `GET /vacancies` now reads an optional token (a missing or bad token counts as anonymous). The vacancies page loads on the Next.js server, which has no access to the token in `localStorage`. The latest-vacancies block on the home page uses `GET /vacancies/latest` instead (anonymous, cached, no token needed). For a logged-in user, fetch the list (and the details page) from the browser with the `Authorization` header, or `myApplication` is always `null` and `isBookmarked` always `false`. Anonymous visitors can keep the server-rendered list.

**Parsers to change.** `parseVacancy` requires `requirements`, which cards do not have, so list items (public list, home latest block, `mine`, `admin`) need a card parser; the details page keeps the full parser.

**Apply button** (cards and details page, role `user`):
- Green "Apply", clickable: `myApplication` is `null` and the vacancy is open (published, not expired, `companyApproved` true).
- Blue "Reapply", clickable: `myApplication.canReapply` is true.
- Grey "Applied" (`submissions` 1) or "Reapplied" (`submissions` 2), disabled: any other application.
- Grey "Apply", disabled: no application and the vacancy is expired, closed or `companyApproved` is false.
- The button text never says why it is disabled; a tooltip on a wrapper around the button shows the reason on hover, and on tap on phones.
- Anonymous visitors see Apply; it goes to sign-in.
- TODO (later, decided 2026-11-12): also show a small badge with the application status on cards and the details page, read from `myApplication.status` (for example "Interview" or "Rejected"). The backend already sends it; no backend change.

**Bookmark heart** (cards and details page): only for logged-in users, filled when `isBookmarked` is true; a click calls `POST` or `DELETE /vacancies/:id/bookmark`. Hidden for anonymous visitors (decided), and for companies and admins, who cannot bookmark (403).

| Route | Who |
| --- | --- |
| `GET /vacancies` | public, published and not expired |
| `PUT`/`DELETE /companies/:id/rating` | role `user` only (strict limit) |
| `GET /companies/top-rated` | public, 5 best rated approved companies (5+ ratings), edge cached 60 s |
| `GET /vacancies/latest` | public, anonymous cards, 5 most recently approved (first approval time) published and not expired, edge cached 60 s |
| `GET /vacancies/categories/top` | public, `{ items: [{ category, count }] }`, top 7 categories by open vacancies, edge cached 60 s |
| `GET /vacancies/:id` | public sees `published` and `closed`; the owner sees all; an admin sees every submitted vacancy (a `notSubmitted` one gives 404) |
| `GET /vacancies/mine` | company, all statuses including `notSubmitted`, filter `status` |
| `GET /vacancies/admin` | admin, submitted vacancies only, filters `status` (not `notSubmitted`: 400), `companyId` |
| `POST /vacancies` | company, JSON body. Creates a `notSubmitted` vacancy (not final, see below). Send photos separately. 404 `Company not found` if the company was deleted while the request ran |
| `POST /vacancies/:id/photos` | company owner, one image per request (max 4 MB and 20 megapixels) |
| `DELETE /vacancies/:id/photos/:photoId` | company owner |
| `PATCH /vacancies/:id` | company owner, any create field |
| `POST /vacancies/:id/submit` | company owner, no body, sends the vacancy for review (may need payment) |
| `POST /vacancies/:id/extend { deadline }` | company owner, moves the deadline later (may need payment) |
| `PATCH /vacancies/:id/close` | company owner, only an active `published` vacancy (else 400); an open extension checkout is cancelled, so it can no longer be paid; unanswered (`invited`) invitations to it turn `cancelled` |
| `PATCH /vacancies/:id/approve { updatedAt? }`, `/reject { reason?, updatedAt? }` | admin, always send `updatedAt` exactly as on the card or page the admin is looking at (2026-11-30): 409 `Vacancy changed, try again` when the company changed the vacancy since then, so reload it and let the admin read the new version before deciding; without `updatedAt` there is no such check; only `pending` vacancies with a future deadline (else 400); approve also answers 400 `Company is not approved` when the company was revoked (reject still works and refunds) |
| `DELETE /vacancies/:id` | owner or admin (admin cannot delete a `notSubmitted` one: 404); 409 `Vacancy changed, try again` when it changed at the same moment (a submit from another tab): reload and press again |

`POST /vacancies` also accepts multipart with a `photos` field, but do not use it: Vercel rejects request bodies over about 4.5 MB, so upload one photo per request with `POST /vacancies/:id/photos`.

### Creating is not final: submit

- A new vacancy is `notSubmitted`. It never reaches the admin until the company calls `POST /vacancies/:id/submit`. Show a clear "Not submitted" label, a short message ("Submit this vacancy to send it for review") and a Submit button on the owner's list and detail page.
- Submit works only on a `notSubmitted` vacancy of an approved company with a deadline in the future. Errors (400): `Edit the rejected vacancy before submitting it again` (a rejected vacancy: a never-published one becomes a draft after the edit and is submitted again; a published-before one goes back to review by the edit alone), `Vacancy is already submitted` (pending, published or closed), `The deadline has passed, change it before submitting` (edit the deadline with `PATCH`, then submit). 409 `Vacancy changed, try again` and `Another payment was just started, try again`: retry.
- Submit takes one credit: first a plan credit (`credits`), then a purchased credit (`purchasedCredits`). With no credit the company pays for this one vacancy with Stripe: $5 on Pay as you publish, $3 on Plus, $2 on Elite.
- Both submit and extend answer `200` with one of two shapes. Branch on `status`:
  - `{ status: 'done', vacancy }`: finished. For submit the vacancy is now `pending`.
  - `{ status: 'paymentRequired', checkoutUrl }`: send the browser to `checkoutUrl` (`window.location.assign`). Pressing Submit again while a payment is open returns the same link.
  - 409 `Payment is being processed, try again in a moment` (submit and extend): the vacancy's checkout was just paid and Stripe's confirmation is still being applied. Show the message and reload the vacancy after a second or two; never treat it as unpaid. Pressing Submit or Extend after paying applies that payment and returns `done` instead of a new link.
  - 503 `Payment provider unavailable, try again in a moment` (submit and extend): only when no credit covers the action and Stripe could not be reached to check the vacancy's stored checkout, so the backend refuses to open a new one (that could charge twice). Free actions and credit spends never get it. Show the message with a retry button; nothing changed.
- After a payment the person comes back to `/company/vacancies?payment=success&session_id=cs_...` (or `?payment=cancelled`). On success call `GET /payment/confirm?sessionId=<session_id>` (see Billing), then reload the list.
- Warn near the Submit button and before the Stripe redirect: credits and payments are not refunded in cash.

### Review, rejection and refunds

- The admin approves or rejects a `pending` vacancy. Approve sets `published`. A first approval starts the 60-day window (below).
- Rejecting a vacancy that was **never published** returns the credit that paid for it (a plan credit goes back to `credits` up to the plan limit, a purchased one or a paid vacancy goes to `purchasedCredits`). Editing it afterwards makes it `notSubmitted` again: the company must press Submit again and pay again. Tell the company this on the rejected screen.
- Rejecting a vacancy that was **published before** gives no refund. Editing it sends it back to `pending` for free, no new Submit.
- Deleting a `notSubmitted` vacancy is free. Deleting a `pending` never-published vacancy returns its credit. Deleting any other vacancy returns nothing. An admin delete never returns a credit.
- Editing content on a `published` or `rejected` vacancy (any field except `deadline`, or adding a photo) sends it back to `pending`. Only a value that differs from the stored one counts: a save that sends the same values changes nothing (status and `updatedAt` stay) and answers the vacancy as it is, so the edit form may send the whole form. Removing a photo sends only a `rejected` vacancy back. A change of the deadline alone never changes the status.

### The 60-day window, deadline and extension

- At the first approval the vacancy gets a window of 60 days: `freeWindowEndsAt` (owner and admin view only) falls on the last day the company can choose as a deadline without paying again; since 2026-11-30 that whole Tbilisi day is free (a deadline up to 23:59:59.999 Tbilisi time), whatever the time in `freeWindowEndsAt`. The deadline itself is chosen by the company and is at most 60 days from today when set in a create, or in an edit of a vacancy that was never published (400 `The deadline can be at most 60 days from today`). An edit of a vacancy that was published before can only move the deadline earlier: any future date before the current one is allowed, even when a paid extension put the current deadline more than 60 days away (fixed 2026-11-21; it was refused before).
- Once a vacancy has been published (`firstPublishedAt` is set), `PATCH` refuses a later deadline (400 `Use the extend route to move the deadline later`). A shorter deadline is allowed through `PATCH`.
- Extend: `POST /vacancies/:id/extend { deadline }`. Only vacancies published at least once and not closed (400 `Only vacancies that were published can be extended`, `Closed vacancies cannot be extended`). The new deadline must be later than the current one and in the future (400 `The new deadline must be later than the current one`).
  - Deadline on or before the end of the window's last Tbilisi day: free, immediate, no admin review. An expired vacancy becomes live again. Answer `{ status: 'done', vacancy }`.
  - Deadline after that day: costs one credit (plan, then purchased) or a payment ($5, $3 or $2 by plan), and the window grows by 60 days. The deadline can be at most the window end plus 60 days, that whole Tbilisi day included (400 `A paid extension can move the deadline to <ISO date> at most`). Answer is `done` or `paymentRequired`, as in submit. A paid extension is never refunded.
- While a published-before vacancy is not live (`pending` or `rejected`) the window clock is paused. The pause is added to the window when the admin approves, and the real free limit of an extension grows while the vacancy waits. `freeWindowEndsAt` does not show that growth, so write the extend screen as "free until about X" and let the response decide. `done` means the deadline moved, either for free or by spending 1 credit right away with no further question; `paymentRequired` means the company has no credit left and must pay. A `done` answer spent a credit when `vacancy.freeWindowEndsAt` in it differs from the value before the call. Never tell the user the call only asks about the cost: say before the click that a date past the free period uses 1 credit at once, or opens a payment page.
- If the deadline passes while a vacancy waits for review, the admin cannot approve it (400, `Only pending vacancies with a future deadline can be reviewed`). The status shows `expired`. A vacancy published before: the company uses Extend. A vacancy never published: the company sets a new deadline with `PATCH` (a deadline-only change is free and keeps it in the review queue).
- Expired vacancies that were published before cannot be edited until extended (400 `Expired vacancies must be extended before they can be changed`). Show a clear Extend button on them.
- Frontend copy to add: a note at creation and next to Submit about the 60-day rule, the window end date on the owner's detail page, and on the extend screen "free until about X" or "may cost 1 credit and adds 60 days".

Filters on every list: `q`, `category`, `location`, `workMode`, `employmentType`, `salaryMin`, `salaryMax`, `currency`, `sort` (`date`, `-date`, `salary`, `-salary`, `deadline`, `-deadline`, default `-date`; on the public `GET /vacancies` `date` means first approval time, the same as the home "Latest" block, on `mine` and `admin` it means creation time), plus `page` and `take`. `category` takes only the 34 job category names (400 otherwise). Salary filters and the salary sort do not convert currencies: always send `currency` with `salaryMin`, `salaryMax` or a salary sort (the currency picker offers no "Any" then; preselect USD).

## Billing and plans (company only, `/payment` and `PATCH /companies/:id/plan`)

All amounts are USD. Stripe hosts every payment page: the frontend only redirects there and handles the return.

| Plan (`plan` value) | Price | Credits | One vacancy without a credit |
| --- | --- | --- | --- |
| `payAsYouPublish` | $0 a month | 0 | $5 |
| `plus` | $29.99 a month | 15 a month | $3 |
| `elite` | $44.99 a month | 40 a month | $2 |

- **Credits.** One credit pays for one submit or one paid extension. `credits` are plan credits: set to the plan amount when a plan starts, reset to it on every monthly renewal, no rollover, 0 when the plan ends. `purchasedCredits` never expire: they come from refunds of vacancies paid with money. Plan credits are spent first. Both numbers are on the company response and on `GET /auth/me`.
- **Onboarding.** Choosing a plan is the last onboarding step: until a plan exists `isProfileComplete` is false and the admin cannot approve the company. Free plan: `PATCH /companies/:id/plan { plan: 'payAsYouPublish' }` (self only, accepts only that value, 400 `A plan is already chosen` if one exists) returns the company. Paid plan: `POST /payment/checkout { plan: 'plus' | 'elite' }` returns `{ url }`; redirect there. It answers 400 `Cancel your current plan before choosing another one` when the company already has a paid plan: there is no in-place switching, the company cancels in the portal and subscribes to the other one. The same 400 comes when Stripe already holds a live subscription for the company that the app has not recorded yet (a payment made seconds ago). Starting a new plan checkout ends any earlier open plan checkout of that company, so only the newest checkout page can be paid; an old tab shows Stripe's "expired" page. If two plan payments still go through at the same moment, the second subscription is cancelled at once and its payment is refunded in full.
- **Return from a plan checkout:** `/company/billing?status=success&session_id=cs_...` or `/company/billing?status=cancelled`. On success call confirm.
- **Confirm:** `GET /payment/confirm?sessionId=<the session_id from the URL>` (company only). It checks the payment with Stripe and applies it if the webhook has not yet, so call it on the return page and it is safe to call again. 404 `Checkout session not found` for a session that is not this company's. 409 `Payment is being processed, try again in a moment` when the webhook is still applying the payment after a 5-second wait (the answer can take that long), and 503 `Payment provider unavailable, try again in a moment` when Stripe does not answer: in both cases the payment is not lost, show the message and let the person try again. Two shapes, tell them apart by `kind`:
  - `{ kind: 'subscription', paid, plan, credits, purchasedCredits, planRenewsAt, planEndsAtPeriodEnd }`
  - `{ kind: 'vacancy', paid, vacancyId?, purpose? ('submit' or 'extend'), vacancyStatus?, deadline?, credits, purchasedCredits }` (`vacancyStatus` is the same derived status as in the vacancy list). `vacancyStatus` and `deadline` are missing when the vacancy no longer exists (deleted after paying; the payment then became one purchased credit). `vacancyId` and `purpose` come from the Stripe session and may be missing on a session not made by this site. Treat all four as optional.
  If `paid` is false show "Payment not completed".
- **Saved cards:** the Stripe payment page for a vacancy (submit or extend) lists the company's saved cards, including the card of its plan, so the company can pick one, or type a new card and tick "save" to keep it for next time. Plan checkouts save their card automatically, because the monthly renewal needs it. Stripe's payment pages offer cards only (Apple Pay and Google Pay included) and never ask for a phone number, because Stripe Link is turned off. The page and the cards are Stripe's; the site stores no card data and needs no card form. Add one line near the billing button: "Your saved cards can be managed in the billing portal."
- **Portal:** `POST /payment/portal` (no body) returns `{ url }`. The company adds and removes saved cards, chooses the default card (the one plan renewals charge; a card added in the portal is also offered on Stripe's payment pages a moment later, once the backend has added the company name to it), cancels the plan and sees invoices there, and returns to `/company/billing`. 400 `No billing account yet` for a company that never started a Stripe payment (a vacancy payment page or a plan checkout creates the billing account, even if the company leaves without paying). Cancelling keeps the plan until the end of the billing period: `planEndsAtPeriodEnd` is true and `planRenewsAt` is the end date, show "Ends on <date>".
- **Plan ends.** If a renewal payment fails the plan ends at once: `plan` becomes `payAsYouPublish` and `credits` becomes 0, and the company gets an email. If the bank asks for confirmation (3D Secure) the plan stays for up to 5 days while the company confirms through the emailed link. During those 5 days the portal shows the plan as cancelling; "Don't cancel" there does not keep the plan (the 5-day end comes back), only confirming the payment does. `planEndsAtPeriodEnd` stays false during the wait unless the company itself chose to cancel. Published vacancies are not affected when a plan ends.
- **Warnings to show:** no cash refunds anywhere; a rejected never-published vacancy returns its credit; a published vacancy is never refunded.
- The webhook (`POST /payment/webhook`) is Stripe to backend only. Do not call it.
- Rate limit: checkout, portal, plan, submit and extend allow 5 requests a minute (429).

## Applications

Built: apply, reapply and withdraw (users), the user's own list, the company's applicant list, status changes by the company, links to the application files, and `myApplication` on vacancy cards and the details page (see "Lists return light cards" under Vacancies).

**Apply or reapply:** `POST /vacancies/:id/applications`, `multipart/form-data`. All fields are optional, so a user can apply with nothing at all:
- `message`: text, at most 100 words and 800 characters (trimmed; empty means no message). Browsers send each line break in multipart text as CRLF; the backend turns it into LF before the check (2026-12-01), so a line break counts as one character like in the textarea and the stored message compares equal to the typed one.
- `useProfileCv`: `true` or `false`. `true` attaches a copy of the user's profile CV.
- `cv`: one PDF file, at most 2 MB. Do not send it together with `useProfileCv: true` (400).
- `coverLetter`: one PDF file, at most 2 MB.
- `keepPrevious`: `true` or `false`, used only on a reapply (ignored on a first apply). `true` keeps the message, CV and cover letter the application already holds for every field the request does not send again. A field that is sent replaces the old one. After a reject the application still holds everything the user sent; after a withdraw it holds nothing, so there is nothing to keep.

The same route sends a first application and a reapply. Response (both apply and withdraw):

```
{ id, vacancy, status, message, hasCv, hasCoverLetter, submissions, locked, viaInvitation, previousOutcome, appliedAt, firstAppliedAt }
```

`viaInvitation` is `true` when the latest submission was made by accepting a company's invitation (see "Invitations"); a normal apply or reapply sets it to `false`.

`status`: `submitted`, `viewed`, `interview`, `accepted`, `rejected`, `withdrawn`. `submissions` is 1 or 2. `previousOutcome` is `null`, or `withdrawn` / `rejected` after a reapply. `message` is `''` when none. `appliedAt` is the time of the latest submission; `firstAppliedAt` is the time of the first one and never changes, so on a reapply (`submissions` 2) show both, the original time in a quieter style and the reapply time as the main one (design is up to the frontend).

Errors:
- 404 `Vacancy not found`: the vacancy does not exist or is not public, or it was deleted while the request ran (nothing is saved then).
- 401 `Permission denied`: the account no longer exists (an old token after account deletion). Sign the person out.
- 400 `This vacancy is closed`, `This vacancy has expired`, `This company is not accepting applications right now` (the company is not approved).
- 400 `You have no profile CV` (with `useProfileCv: true`), 400 `Choose either your profile CV or a new CV file, not both`, 400 `Only PDF files are allowed`. A file over 2 MB gives 413.
- 409 `You already applied to this vacancy`: an active application exists.
- 409 `You cannot apply to this vacancy again`: both attempts are used, or the user withdrew an accepted application.
- 403 for a company or admin token.

**Reapply rules:** a user gets at most two submissions per vacancy, never two active at once. A reapply is allowed only after the first application ended (`rejected` by the company or `withdrawn` by the user), and never after withdrawing an `accepted` application (`locked: true`). A reapply replaces the old files and message with the newly sent ones; anything not sent is removed, unless `keepPrevious: true` is sent, which keeps every field that is not sent again.

**Same-content warning (decided 2026-11-09):** when a user reapplies after a reject, the frontend warns if the new submission would repeat the rejected one. It counts as a repeat when `keepPrevious: true` is sent with nothing new, or when the old application had no message, no CV and no cover letter and the new one has none either (the user was rejected for an empty application and is sending an empty one again), or when the typed message equals the old one and no file changed. The text is the same in every case, for example: "Sending new files or a new message is recommended, because this application was rejected earlier and you are about to send the same content again." Two buttons, yes (send anyway) and no (go back to the form). The frontend needs the old message, `hasCv` and `hasCoverLetter` for this: they come from `GET /applications/mine`. A reapply after a withdraw has no old content, so only the empty-versus-empty case can apply.

**Withdraw:** `PATCH /applications/:id/withdraw { status? }`, always send `status` exactly as shown on the row when the confirm window opened (2026-12-01). Allowed from `submitted`, `viewed`, `interview` and `accepted`, whatever the vacancy status. It deletes the CV copy, the cover letter and the message. Errors: 400 `Application is already withdrawn`, 400 `A rejected application cannot be withdrawn`, 403 `No permission` (someone else's), 404 `Application not found`, 409 `Application changed, try again` (the company changed the status since the page loaded; nothing was withdrawn. Reload the list and close the confirm window, so the user sees the new status and, for `accepted`, the accepted warning before deciding again).

**Apply flow in the UI (decided 2026-11-09):**
- The full apply form (message, CV choice, cover letter) lives only on the vacancy details page. One CV source at a time: the profile CV or a new upload.
- The Apply button on a vacancy card opens a small confirm window saying that a CV, a cover letter and a short message can be attached on the details page. Its buttons are "Apply anyway" (sends the apply request with no message and no files), "Go to details" (opens the details page with the apply form), and a separate "Cancel" (closes the window, sends nothing, the user keeps browsing). Reapply from a card works the same way, with "Reapply anyway".
- A visitor who is not logged in also sees Apply; it goes to sign-in.
- Message counters (decided 2026-11-09): the textarea always shows a word counter, "42 / 100 words", counted like the backend (trim, split on whitespace, empty text is 0). The textarea has a hard `maxLength={800}`. A character counter, "790 / 800 characters", appears only once the text passes about 700 characters, turns red at 800, and its space is reserved so the layout does not jump.
- Show a disclaimer on the form when sending without a CV, without a cover letter or message, or with none of them.
- Always show this note on the apply form (and in the card's confirm window): "Applying shares your email and phone number with this company, even if they are private on your profile." The vacancy's company sees the applicant's current email and phone in its applicant list whatever the profile switches say; no other company, user or admin sees them through applications.
- On a reapply, show that this is a reapply after a withdraw or a reject (from `previousOutcome`) and that no attempts remain after it.
- Withdraw asks first: "Withdraw and delete your CV and cover letter from this application?", with a warning that only one reapply is allowed.
- Rate limit: apply and withdraw allow 5 requests a minute (429).

Account deletion: deleting a user keeps their applications for the company as "Deleted user" with no name, files or message. Deleting a vacancy or a company deletes its applications.

### My applications (role `user`)

`GET /applications/mine?page=&take=&status=&q=&sort=`: the user's own applications, newest `appliedAt` first by default. `take` defaults to 10, max 30.
- `status`: filters by application status (any of the six).
- `q`: searches the vacancy title, up to 64 characters. Each typed word (at most 5) must start a word in the title, case ignored, in any order. It combines with `status` and `sort`; `total` respects it. Send it after a short typing pause and reset `page` to 1 when it changes.
- `sort`: `-date` (default, newest first) or `date` (oldest first), by the time of the latest submission (`appliedAt`).

 Response `{ items, total, page, take }`; each item is the apply response above plus:

```
{
  ...apply response fields,
  vacancy: { id, title, company, companyName, logoUrl, deadline, status } | null,
  companyApproved,
  canReapply
}
```

- `vacancy.status` is `published`, `expired`, `closed` or `unavailable`. `unavailable` means the company edited the vacancy and it waits for admin review (or the edit was rejected); the details page answers 404 to users meanwhile. Show "Temporarily unavailable" and the title as plain text. Link the title to the vacancy only for `published`, `expired` and `closed`. The application itself always stays in the list and keeps its own status. While `unavailable`, `vacancy.title` is the last title the admin approved, never the edited one, and `q` searches that same title.
- `vacancy` is `null` only if the vacancy was deleted during the request (its applications are deleted with it); skip such an item.
- `companyApproved: false`: show the warning "This company currently has no approved status" and the company name as plain text (its public page answers 404).
- `canReapply: true` shows the blue Reapply button on that item. It is true only when the application is `rejected` or `withdrawn`, it was the first submission, it is not locked, the vacancy is `published` and the company is approved.
- Use skeleton loaders while the list loads.

### Applicant list (role `company`)

`GET /vacancies/:id/applications?page=&take=&status=&q=&sort=&focus=`: the applicants of one of the company's own vacancies. Only an approved company can use it (403 `Your company must be approved to manage applications`; the applications stay and show again after approval). 404 `Vacancy not found`, 403 `No permission` for another company's vacancy.
- `status`: filter by application status.
- `q`: name search, up to 64 characters (a search box above the list). Each typed word (at most 5) must start the first name or the last name, case ignored, in any order: "ana zu" finds Ana Zuri. Withdrawn and deleted-user rows never match, so they disappear while `q` is set. `total`, `sort` and `focus` all respect `q`; results keep the chosen `sort` (no match ranking). Send it after a short typing pause, and reset `page` to 1 when it changes.
- `sort`: `-date` (default, newest `appliedAt` first), `date`, `name` (last name, then first name, A to Z, case ignored; a user without a last name sorts by first name), `-name`, `age` (youngest first), `-age` (oldest first). In the name and age sorts hidden rows go last; in the age sorts applicants without a birth date (Google sign-ups) come after those with one and before hidden rows.
- `focus=<applicationId>`: returns the page that contains that application for the given `status` and `sort`, and `page` in the response is that page. Show it, scroll to the row with that `id` and highlight it. Use it when a notification opens an applicant. If the application is not in the filtered list, the requested `page` is returned as usual.

Response `{ items, total, page, take }`. Two item shapes, told apart by `hidden`:

```
{
  id, status, appliedAt, firstAppliedAt, hidden: false,
  isReapply, viaInvitation, previousOutcome, message, hasCv, hasCoverLetter,
  applicant: { id, firstName, lastName, avatarUrl, email, phone, age }
}
{ id, status, appliedAt, hidden: true }
```

- `viaInvitation: true`: the applicant applied by accepting this company's invitation from one of their publications. Show a small "Invited" badge on the row. Such an application has no message; its CV and cover letter are copies of the publication's files (either may be missing).

- `hidden: true` is a withdrawn application or a deleted user. Show only the status ("Withdrawn" or "Deleted user") and the time, no link, no files, no status controls. `id` is the application's id, for the row key and `focus`.
- `isReapply` is true on a second submission; then show `previousOutcome` and the reapply time (`appliedAt`) as the main time and `firstAppliedAt` in a quieter style.
- `age` is `null` for applicants without a birth date: show nothing. `avatarUrl` is `''` when none: show the default user picture (see "Pictures" under Base). Small square avatar.
- `applicant.id` links to the public profile `GET /users/:id/profile`. Application data (message, files, email, phone) is shown here whatever the user's profile switches say.
- Use skeleton loaders while the list loads.

### Status change (role `company`)

`PATCH /applications/:id/status { status, appliedAt? }`, always send `appliedAt` exactly as on the row the company is looking at (2026-12-01): 409 `Application changed, try again` when the user withdrew and reapplied, or reapplied after a rejection, since then: reload and let the company read the new application. After a reload drop every status kept from earlier changes on the page, so rows show what the backend returned. `status` one of `viewed`, `interview`, `accepted`, `rejected`, in any order (a rejected application can be changed later). Approved company owning the vacancy only. Returns `{ id, status, appliedAt }` only; update the status on the card you already have, do not expect applicant details in the answer. Errors: 404 `Application not found`, 403 `No permission`, 403 `Your company must be approved to manage applications`, 400 `A withdrawn application cannot be changed`, 400 `This applicant deleted their account` (status controls are hidden on hidden rows, so this only comes from a direct call), 409 `Application changed, try again` (the application on the screen is no longer the current one, or another request changed it at the same moment; reload). Rate limit: 20 a minute (429). Disable the status control while a request is running, so a double click does not send a second request.

### Application files (roles `user` and `company`)

`GET /applications/:id/cv` and `GET /applications/:id/cover-letter` return `{ url, expiresIn }`, a link valid 300 seconds, the same shape as `GET /users/:id/cv`. Allowed for the applicant and for the vacancy's approved company; everyone else, and any withdrawn application, deleted user or missing file, gets 404 `File not found`. Admins get 403. Show "CV" and "Cover letter" buttons only when `hasCv` / `hasCoverLetter` is true.
- The PDF opens in the browser's PDF viewer; the viewer chooses whether to download it.
- Call the route on every click and never store the link: after 5 minutes it answers an S3 "Access Denied" page (a download already started still finishes).
- Open it in a new tab without being stopped by pop-up blockers: on click, open an empty tab first (`const tab = window.open('', '_blank')`), then set `tab.location.href = url` when the request answers, and close the tab if the request fails. When the browser still blocks the tab (`window.open` returns `null`), do not stop with an error: fetch the link and open it in the same tab (`window.location.href = url`). This applies to every file button (application, publication and profile CV files), including `CvPanel.tsx`, which has its own copy of the code.

## Notifications (roles `user` and `company`, `/notifications`)

A bell in the header for users and companies. Admins get 403 on every route. The backend creates notifications by itself when the events below happen; the frontend only reads and manages them.

| Route | Body / query | Returns |
|---|---|---|
| `GET /notifications/badge` | none | `{ unseenCount }` |
| `PATCH /notifications/seen` | none | `{ unseenCount: 0 }` |
| `GET /notifications` | `page`, `take` (use `take=5`) | `{ items, total, page, take, unreadCount }`, newest first |
| `PATCH /notifications/:id/read` | none | the notification |
| `PATCH /notifications/:id/lock` | `{ locked: true \| false }` | the notification |
| `DELETE /notifications/:id` | none | the deleted notification |
| `DELETE /notifications` | none | `{ deleted }` (number removed) |

**Item:** `{ id, type, read, createdAt, data, target, locked, expiresAt, lockedAt, daysLeft, hoursLeft }`.
- `type`: one of the fifteen below. Build the sentence from `type` and `data`.
- `data`: a snapshot taken when the notification was made, so it stays readable after the vacancy, publication or company changes or is deleted. Only the fields a type needs are present: `vacancyTitle`, `companyName`, `status`, `reason`, `planName`, `isReapply`, `publicationTitle`, `alreadyApplied`. `{}` when none.
- `target`: `{ vacancyId, applicationId, publicationId, invitationId }`, each a string or `null`. The target may be deleted by now; a 404 when opening it is normal (show a short "This item no longer exists" message).

**Types.** Who gets it, when, which fields are present, and where a click goes. The suggested sentences are examples; keep them short.

| `type` | Recipient | When | `data` | `target` | Click opens | Example sentence |
|---|---|---|---|---|---|---|
| `newApplication` | company | a user applies or reapplies to one of its vacancies | `vacancyTitle`, `isReapply` | `vacancyId`, `applicationId` | the vacancy's applicant list with `focus=<applicationId>`: jump to the page it returns, scroll to the row and highlight it | "New application for Frontend Developer" / "New reapplication for ..." when `isReapply` |
| `applicationWithdrawn` | company | a user withdraws an application to its vacancy | `vacancyTitle` | `vacancyId`, `applicationId` | the same applicant list with `focus` (the row is now a hidden withdrawn row) | "An applicant withdrew from Frontend Developer" |
| `vacancyApproved` | company | an admin approves its vacancy | `vacancyTitle` | `vacancyId` | the company's vacancy detail | "Frontend Developer is published" |
| `vacancyRejected` | company | an admin rejects its vacancy | `vacancyTitle`, `reason` (only when the admin gave one) | `vacancyId` | the company's vacancy detail | "Frontend Developer was not approved: <reason>" |
| `companyApproved` | company | an admin approves the company | `companyName` | none | the company dashboard | "Your company is approved" |
| `companyRevoked` | company | an admin revokes the company's approval | `companyName` | none | the company dashboard | "Your company approval was revoked" |
| `planEnded` | company | a paid plan ends: a failed renewal or a cancellation that reached its end date | `planName` | none | `/company/billing` | "Your Plus plan has ended" |
| `planPaymentActionRequired` | company | a plan renewal needs the bank's confirmation (3D Secure); the company has 5 days, and if it does not confirm, `planEnded` follows | `planName` | none | `/company/billing` | "Your bank needs a confirmation for your Plus renewal. Check your email within 5 days to keep your plan." |
| `applicationStatusChanged` | user | a company moves the user's application to `interview`, `accepted` or `rejected` (never for `viewed`) | `vacancyTitle`, `companyName`, `status` | `vacancyId`, `applicationId` | My applications with the application highlighted (`/applications?focus=<applicationId>`), the same page as the email button (2026-12-02: the vacancy detail answers 404 while the vacancy is pending, rejected or deleted) | "Acme moved your application for Frontend Developer to interview" |
| `applicantCompanyRevoked` | user | an admin revokes a company the user has an active application with (not withdrawn and not rejected, 2026-12-02); one notice per revoke, however many of its vacancies the user applied to | `companyName` | none | "My applications" when that page exists, otherwise nothing (mark read only) | "Acme is no longer approved; your applications to it are on hold" |
| `publicationApproved` | user | an admin approves the user's publication (new or edited) | `publicationTitle` | `publicationId` | the user's publication detail | "Your publication Frontend Developer is published" |
| `publicationRejected` | user | an admin rejects the user's publication | `publicationTitle`, `reason` (only when the admin gave one) | `publicationId` | the user's publication detail | "Your publication Frontend Developer was not approved: <reason>" |
| `invitationReceived` | user | an approved company invites one of the user's publications to one of its vacancies | `companyName`, `vacancyTitle`, `publicationTitle` | `vacancyId`, `publicationId`, `invitationId` | `/invitations?focus=<invitationId>` | "Acme invited you to apply to Frontend Developer" |
| `invitationAccepted` | company | the user accepted the company's invitation; when the accept created or reapplied an application, this is also the company's notice of it (no separate `newApplication` is sent) | `vacancyTitle`, `publicationTitle`, `isReapply` (true when accepting used the user's reapply), `alreadyApplied` (true when the user already had an active application on that vacancy, so the accept created nothing; the application is the one the company already knows, and its row has no "Invited" badge) | `vacancyId`, `applicationId`, `invitationId` | the vacancy's applicant list with `focus=<applicationId>` (the row has the "Invited" badge unless `alreadyApplied`) | three sentences, chosen from `data`, see "`invitationAccepted` wording" below |
| `invitationDeclined` | company | the user declined the company's invitation | `vacancyTitle`, `publicationTitle` | `vacancyId`, `invitationId` | the company's sent invitations, filtered to that vacancy | "Your invitation for Frontend Developer was declined" |

**`invitationAccepted` wording.** One type, three situations, told apart by `data.alreadyApplied` and `data.isReapply`. The sentences are examples; the frontend may word them differently, but it must tell the three cases apart and must not say "new application" when `alreadyApplied` is true:

| `alreadyApplied` | `isReapply` | What happened | Example sentence |
|---|---|---|---|
| `false` or missing | `false` or missing | the accept created the user's first application on the vacancy | "Your invitation was accepted: new application for Frontend Developer" |
| `false` or missing | `true` | the accept reapplied after an earlier reject or withdraw (the user's only reapply) | "Your invitation was accepted: reapplication for Frontend Developer" |
| `true` | `false` | the user already had an active application, so the accept created nothing | "Your invitation for Frontend Developer was accepted; the applicant had already applied" |

When `alreadyApplied` is `true`, `isReapply` is always `false`. In the first two cases the applicant row has the "Invited" badge; in the third it does not, because that application did not come from the invitation. In all three the click opens the applicant list with `focus=<applicationId>`.

Approving an already approved company or revoking an already revoked one creates nothing. A company approved, revoked, approved and revoked again gets a notice each time.

**Tone, color and icon.** Show importance with three tones, not a color per type, and keep the panel calm:
- Color only on a small icon and a thin left border of the item. Text and background stay the normal theme colors.
- No red inside the panel: red belongs to the badge. Amber is the strongest tone.
- Read state is separate: unread bold, read normal, in every tone.

| Tone | Color | Types |
|---|---|---|
| Positive | green | `vacancyApproved`, `companyApproved`, `publicationApproved`, `invitationReceived`, `invitationAccepted`, `applicationStatusChanged` with `status` `interview` or `accepted` |
| Needs attention | amber | `vacancyRejected`, `companyRevoked`, `planEnded`, `planPaymentActionRequired`, `applicantCompanyRevoked`, `publicationRejected`, `applicationStatusChanged` with `status` `rejected` |
| Info | neutral (the theme's muted color) | `newApplication`, `applicationWithdrawn`, `invitationDeclined` |

Each type also gets its own icon shape, so items differ even within one tone (lucide names): `newApplication` inbox, `applicationWithdrawn` undo, `vacancyApproved`, `companyApproved` and `publicationApproved` check, `vacancyRejected` and `publicationRejected` x, `companyRevoked` and `applicantCompanyRevoked` shield-off, `planEnded` credit-card, `planPaymentActionRequired` triangle-alert, `applicationStatusChanged` calendar for `interview`, check for `accepted`, x for `rejected`, `invitationReceived` mail, `invitationAccepted` handshake, `invitationDeclined` mail-x.

**Emails.** Some events also send an email; the bell notification is created either way. Emailed: `companyApproved`, `companyRevoked`, `applicationStatusChanged` (at most 3 emails per application in any 12 hours; further changes in that time send only the bell), `invitationReceived`, `planEnded` only after a payment failure (a failed renewal or a 3D Secure confirmation that was not made in time; a cancellation the company chose gets the bell only), and `planPaymentActionRequired` (the email carries the confirmation link; the bell notice only points to billing and the email). Not emailed: `vacancyApproved`, `vacancyRejected`, `newApplication`, `applicationWithdrawn`, `applicantCompanyRevoked`, `publicationApproved`, `publicationRejected`, `invitationAccepted`, `invitationDeclined`. The email buttons link to these frontend pages, so keep them working: `/dashboard` (company approved or revoked), `/applications?focus=<applicationId>` (application status, button "View application"; it was `/vacancies/:id`, which answers 404 while the vacancy waits for review, was rejected after an edit or was deleted, 2026-12-02), `/company/billing` (plan ended), `/invitations?focus=<invitationId>` (invitation received).

**Badge.** Red circle on the bell with `unseenCount`: notifications created since the bell was last opened. The number is capped at 100, so show `99+` when it is above 99, and hide the circle at 0. Call `GET /notifications/badge` on page load and refresh it every 5 minutes, only while the browser tab is visible (every call is a backend function run, so do not poll faster). When the user opens the bell, call `PATCH /notifications/seen` and hide the circle. The badge has nothing to do with read state.

**Panel.** Opens in the page (not a new page or tab) and loads `GET /notifications?take=5&page=N`; pages change inside the panel. Unread items (`read: false`) are bold, read ones normal. A click calls `PATCH /notifications/:id/read`, then opens the target. `unreadCount` is there if you want to show it. Use skeleton loaders while it loads.

**Lifetime and lock.** Every notification is deleted automatically 30 days after it was created. The lock icon is one toggle button: send `{ locked: !item.locked }` and replace the item with the answer. Locking freezes the countdown; unlocking resumes it with the time that was left (locked with 1 day left, unlocked a week later: deleted 1 day after unlocking). Sending the state it already has changes nothing.
- Show the countdown from the backend values, never compute dates yourself.
- Do not print the countdown as a text line on every notification. Show a small warning icon only on unlocked notifications with `daysLeft` 5 or less (including `daysLeft` 0 with `hoursLeft`); older ones and locked ones show no warning. On hover (desktop) or tap (phones) it opens a tooltip with the countdown text below, and for an unlocked notification a hint that the lock icon keeps it. The icon needs its own tap target, so tapping it does not open the notification.
- Unlocked (`locked: false`): `expiresAt` is set, `lockedAt` is `null`. Show "Deleted in N days" from `daysLeft`; when `daysLeft` is 0, show "Deleted in N hours" from `hoursLeft`, or "Deleted in less than an hour" when `hoursLeft` is 0. You may also show the date from `expiresAt`.
- Locked (`locked: true`): `expiresAt` is `null`, `lockedAt` is the time it was locked. Show "Frozen, N days left" (`daysLeft`, or hours from `hoursLeft` when `daysLeft` is 0, or "less than an hour left" when `hoursLeft` is 0) and "locked since <lockedAt>".
- `daysLeft` rounds up (a new notification shows 30). `hoursLeft` is `null` whenever `daysLeft` is 1 or more; under one day it is a whole number of hours rounded down, so `0` means under an hour. Check `hoursLeft !== null`, not whether it is truthy.

**Deleting.** The X on an unlocked notification calls `DELETE /notifications/:id` at once. The X on a locked one first asks "Delete this locked notification?" and deletes only after confirming. "Clear all" calls `DELETE /notifications`, which skips locked notifications; reload the panel afterwards.

**Errors.** 404 `Notification not found` (wrong id, another account's notification, or already deleted), 409 `Notification changed, try again` on lock when another tab changed it at the same moment (reload), 400 when `locked` is missing or not a boolean.

## Bookmarks (role `user`, saved vacancies)

Only users bookmark; companies and admins get 403 on all three routes.

- `POST /vacancies/:id/bookmark`: adds. No body. Answers `{ bookmarked: true }`. Sending it again changes nothing and answers the same, so a double click is safe. 404 `Vacancy not found` unless the vacancy is publicly visible: published, expired or closed ones can be bookmarked; drafts, pending and rejected ones answer 404, the same as the details page.
- `DELETE /vacancies/:id/bookmark`: removes. Answers `{ bookmarked: false }` whether or not it was bookmarked. Works for any vacancy id, so an unavailable vacancy can still be removed from the list.
- `GET /bookmarks?page=&take=`: the user's bookmarks, newest bookmark first. `take` defaults to 10, max 30. Answers `{ items, total, page, take }`.

```
{
  id,
  createdAt,
  vacancy: { id, title, excerpt, category, employmentType, workMode, location, salaryMin, salaryMax, currency, deadline, createdAt, firstPublishedAt?, company, companyName, logoUrl, status, companyApproved, myApplication, isBookmarked } | null
}
```

Breaking change: `vacancy` is now the same light card as the public list (see "Lists return light cards" under Vacancies), and `companyApproved` moved from the item into `vacancy`. Render it with the same card component, so Apply, Reapply and the heart behave the same as on the main list; `isBookmarked` is always `true` here.

- `id` is the bookmark id; use `vacancy.id` for the remove call and for links.
- `vacancy.status` is `published`, `expired`, `closed` or `unavailable`. `unavailable` means the company edited the vacancy and it waits for admin review (or the edit was rejected); the details page answers 404 to users meanwhile. Show "Temporarily unavailable" and the title as plain text, with the remove button. Link the title only for `published`, `expired` and `closed`. Bookmarks of unavailable, closed and expired vacancies stay in the list until the user removes them.
- While `unavailable`, the card shows the last version the admin approved (title, excerpt, category, work mode, employment type, location, salary, currency), never the edited one; `deadline` and `status` are current.
- `salaryMin` and `salaryMax` are `null` when not set.
- `vacancy` is `null` only if the vacancy was deleted during the request (bookmarks are deleted with it); skip such an item.
- `vacancy.companyApproved: false`: show the warning "This company currently has no approved status" and the company name as plain text (its public page answers 404).
- Deleting the user account deletes the bookmarks.
- Use skeleton loaders while the list loads.

## Publications (job seekers' "looking for a job" posts)

A user publishes a post saying what job they are looking for; an admin reviews it; approved companies browse published posts and invite the user to one of their vacancies. Free for users. Built: the user side, admin review, the company board (browse, open, files) and invitations (see "Invitations" below).

Only role `user` creates and manages publications; admins review them. Approved companies browse the board and open publications and their files (read only); every other publication route answers 403 for companies.

**Routes (owner = the user who created it):**

| Route | Who | Body / query | Returns |
|---|---|---|---|
| `POST /publications` | user | JSON, fields below | the publication |
| `GET /publications` | approved company or admin | board query, see "Company board" | `{ items, total, page, take }` (cards) |
| `GET /publications/mine` | user | `page`, `take`, `status`, `sort` (`date`, `-date`, default `-date`) | `{ items, total, page, take }` |
| `GET /publications/:id` | owner, admin, or approved company | none | the publication (another user: 403; a company gets the company view, see "Company board") |
| `PATCH /publications/:id` | owner | JSON, any fields below | the publication |
| `PATCH /publications/:id/accepting-invites` | owner | `{ acceptingInvites: true \| false }` | the publication |
| `PATCH /publications/:id/close` | owner | none | the publication |
| `POST /publications/:id/extend` | owner | none | the publication |
| `DELETE /publications/:id` | owner | none | the deleted publication |
| `PATCH /publications/:id/cv` | owner | multipart, field `cv` | the publication |
| `PATCH /publications/:id/cover-letter` | owner | multipart, field `coverLetter` | the publication |
| `DELETE /publications/:id/cv`, `/cover-letter` | owner | none | the publication |
| `GET /publications/:id/cv`, `/cover-letter` | owner, admin, or approved company | none | `{ url, expiresIn }` (presigned, 300 s) |
| `GET /publications/admin` | admin | `page`, `take`, `status`, `sort`, `userId` | `{ items, total, page, take }` |
| `PATCH /publications/:id/approve` | admin | `{ updatedAt? }`: always send the `updatedAt` shown to the admin (2026-11-30); 409 `Publication changed, try again` when the user changed it since then: reload and let the admin read the new version | the publication |
| `PATCH /publications/:id/reject` | admin | `{ reason?, updatedAt? }` (reason max 1000; `updatedAt` as in approve) | the publication |

**Fields (create and edit):**
- `title` (required, max 128), `about` (required, max 3000 characters and 500 words), `category` (required, one of the 34 job categories in section "Vacancies").
- `employmentTypes` (`full-time`, `part-time`, `internship`, `temporary`) and `workModes` (`remote`, `onsite`, `hybrid`): arrays, any number, no duplicates; empty means "any".
- `locations`: up to 10 cities or regions, each max 128. `skills`: up to 20, each max 50.
- `salaryMin`, `salaryMax`: optional desired range (`salaryMin` must be less than `salaryMax`, equal values answer 400; to ask for one fixed amount, send only `salaryMin`), `currency` (`USD` default, `GEL`, `EUR`). On edit `null` removes a salary.
- `experienceYears`: optional whole number 0 to 60. On edit `null` removes it.
- There are no contact fields on a publication. Companies never see the user's email or phone from a publication; they invite, and the user's profile email and phone become visible to that company only when the user accepts the invitation (it creates an application, as for any application). Tell the user this in the publication form: "Companies can invite you; your email and phone are shared only if you accept".
- Edits use the same fields; send only what changes. Empty strings for `title`, `about` and `category` answer 400; arrays sent empty clear the list.

**Item:** `{ id, user, title, about, category, employmentTypes, workModes, locations, salaryMin, salaryMax, currency, skills, experienceYears, acceptingInvites, hasCv, hasCoverLetter, status, expiresAt, createdAt, rejectionReason, timerPaused, updatedAt }`. `salaryMin`, `salaryMax`, `experienceYears` and `expiresAt` are `null` when not set; `rejectionReason` is `''` when none.

**Status:** `pending` (waiting for admin review), `published`, `rejected` (show `rejectionReason` when not empty), `closed` (final), `expired` (its 60 days ran out). There is no draft and no submit step: a new publication goes straight to `pending`.
- Editing a `published` or `rejected` publication, or uploading a CV or cover letter, sends it back to `pending` for a new review. Only a value that differs from the stored one counts: a save with identical values changes nothing and answers the publication as it is. Removing a file sends only a `rejected` one back. Show a short note before saving: "Changes need a new admin review; meanwhile companies cannot see this publication".
- On a `rejected` publication, tell the user to edit and resend it, or delete it to free a slot.
- `closed` and `expired` publications cannot be edited (400). Expired ones must be extended first.

**Limit: 3 active publications.** `pending`, `published` and `rejected` count; `closed`, `expired` and deleted ones do not. Creating a fourth, or extending an expired one while 3 others are active, answers 400 "You can have at most 3 active publications. Close or delete one first". Show the count (for example "2 of 3 active") on the "My publications" page and disable "New publication" at 3.

**Lifetime: 60 days, free to extend.**
- The 60 days start when an admin first approves it; `expiresAt` is the end date. Show "Visible until <expiresAt>" on published ones.
- While an edited publication waits for review (or was rejected after an edit), the timer is paused: `timerPaused: true`. Show "Timer paused during review" instead of the date. The paused time is added back when it is approved again.
- `POST /publications/:id/extend` works on `published` and `expired` ones (400 otherwise) and sets `expiresAt` to 60 days from now. It answers HTTP **200** (201 before 2026-12-03). Offer "Extend" on expired publications and on published ones close to the end.

**Accepting invites:** `acceptingInvites` (default `true`) is the user's own visibility switch, changed with `PATCH /publications/:id/accepting-invites`. When it is off, the publication disappears from the company board, companies can no longer open it or its files (404, except a company with an open or accepted invitation, see "Invitations"), and no new invites can come in; invitations already received stay and can still be accepted; the owner still sees it in their own list. It needs no review. It changes nothing else: `status`, `expiresAt`, `timerPaused` and `updatedAt` stay as they are (so flipping it never makes an admin's approve or reject answer 409), sending the value it already has changes nothing, and the 60-day timer keeps running while the publication is hidden. Show it as a toggle on the publication, next to the status badge. Do not confuse it with `timerPaused`, which only means the lifetime timer is stopped while an edit waits for admin review. The wording and design of the toggle are up to the frontend.

**Creating a publication (one form, several requests).** The form shows the text fields, the CV and the cover letter on one screen with one "Create" button, but the backend takes them in separate requests, because of Vercel's request size limit:
1. `POST /publications` with the JSON fields.
2. Then, with the new `id`, upload the chosen files one after another: `PATCH /publications/:id/cv`, then `PATCH /publications/:id/cover-letter`.
Show a single "Saving..." state for the whole sequence. If an upload fails, the publication is already saved: keep the user on that publication and say "Publication saved, CV upload failed, try again" with a retry button for that file only. Never create the publication a second time. Uploading right after creating needs no extra review, because a new publication is already `pending`. Editing works the same way: send the changed fields with `PATCH /publications/:id`, then upload any changed file.

**Files:** CV and cover letter are PDFs up to 2 MB, one file per request (`cv` or `coverLetter` field). A new upload replaces the old file. Open them through the `GET` routes, inline in a new tab, the same way as application files. Errors: 400 `Only PDF files are allowed`, 413 when over 2 MB, 404 `CV not found` / `Cover letter not found` when removing a file that is not there, 404 `File not found` when opening one that does not exist.

**Close and delete:** "Close" (any status except closed) ends the publication for good and frees its slot; it stays in the list as closed. "Delete" removes it and its files at once; ask "Delete this publication and its CV and cover letter?" first. Deleting the account deletes all publications.

**Admin review page:** list `GET /publications/admin`. With no `status` it returns publications in every status, like `GET /vacancies/admin`; the admin page must default its filter to `pending` on first load (send `status=pending` and keep it in the page URL) and let the admin switch to the others. Each item has `user` (the user id) for a link to `/users/:id/profile`. The admin can open the CV and cover letter to check for scams. Approve and reject only work on `pending` (400 otherwise, 404 when it no longer exists, 409 "Publication changed, try again" when the user edited it at the same moment: reload). The user gets a bell notification for both.

**Admin: queue and account history.** Show these in two places, using the same list routes:
- **Admin panel (moderation queue):** `GET /vacancies/admin` and `GET /publications/admin`, both with `status=pending` set by the page on first load (neither route defaults to it). Approve and reject here.
- **An account's profile, admin view (history):** add a "Vacancies" link on a company's profile and a "Publications" link on a user's profile (decided 2026-12-04: links, not tabs). Each opens the existing admin list filtered to that account, showing every existing item of the account in any status (deleted ones are gone). Companies work now: `GET /vacancies/admin?companyId=<id>` (drafts stay hidden from admins). Users' publications: `GET /publications/admin?userId=<id>` returns all that user's publications in every status when no `status` is sent (built). Each item carries its owner id (`company` on vacancies, `user` on publications), so the queue can link to the profile and the filtered list can link back to the item.

**Company board (approved companies and admins).** `GET /publications` lists publications that are `published`, not expired and have `acceptingInvites` on. An unapproved company gets 403 `Company is not approved` (show the same "waiting for approval" banner as elsewhere); users get 403.
- Query: `page`, `take`, `q` (each word must start a word in the title, the about text or a skill; up to 5 words), `category` (one of the 34 job categories, exact), `location` (word start in any of the preferred locations), `workMode`, `employmentType` (a publication with an empty list means "any" and matches every value), `salaryMin`, `salaryMax`, `currency`, `sort`. Salary works like the vacancy filters: overlapping ranges match, and publications without a salary are left out when a salary filter is sent. As on vacancies, always send `currency` with a salary filter or salary sort (no "Any" then).
- **Relevance (decided 2026-11-15):** when `q` is sent and `sort` is not, results are ordered by relevance first: a word found in the title counts most, then in the skills, then in the about text (with several words the scores add up); ties are newest first. When `sort` is sent it always wins and there is no relevance ordering, so do not send `sort` from the search box by default; send it only after the user picks a sort. There is no `relevance` value for `sort`.
- `sort`: `-date` (default, newest first), `date`, `salary`, `-salary` (by the top of the desired range, else its bottom), `experience`, `-experience` (by `experienceYears`). Publications without a salary, or without experience years, go last in both directions.
- Card: `{ id, title, excerpt, category, employmentTypes, workModes, locations, salaryMin, salaryMax, currency, skills, experienceYears, hasCv, hasCoverLetter, expiresAt, createdAt, author, invitation }`. `excerpt` is the first 250 characters of `about`, cut at a word, with `...` when shortened. `salaryMin`, `salaryMax`, `experienceYears` are `null` when not set.
- `author` is `{ id, firstName, lastName, avatarUrl }` (`avatarUrl` is `''` when none; `author` is `null` in the rare case the account was just deleted). Link the name to `/users/:id/profile`, which applies the user's own privacy switches.
- `invitation`: the state between the viewing company and this publication: `none`, `invited` (sent, not answered), `accepted`, `declined` or `cancelled` (the company cancelled it). `canInvite` (boolean): show the "Invite" button only when it is true (`none`, or `cancelled`/`declined` with a send left, or `accepted` whose vacancy was deleted with a send left; label it "Invite again" for those). Otherwise show a small status label ("Invited", "Accepted", "Declined", "Cancelled"). A company can send at most 2 invitations to one publication: the first one, and one more after it was cancelled or declined, or after an accepted one lost its vacancy (the company deleted it). While an accepted invitation's vacancy exists, accepted is final. After a decline the second invitation must use a different vacancy (leave out the declined `vacancyId` in the vacancy picker). Once both are used, a decline ends it for good. Deleting a vacancy keeps declined, cancelled and accepted invitations and turns unanswered ones into `cancelled`, so it never gives a send back. Admins always get `'none'` and `canInvite: true` but never see an Invite button.
- Company detail: `GET /publications/:id` for an approved company works while the publication is on the board (published, not expired, accepting invites), and also while it is published and not expired and the company has an `invited` invitation on it, or an `accepted` one whose application is not withdrawn (even with `acceptingInvites` off); a `declined` invitation gives no extra access, and withdrawing the application ends the access of an accepted one; otherwise 404 `Publication not found`, and an unapproved company gets 403 `Company is not approved`. It returns the item without `rejectionReason`, `timerPaused` and `updatedAt`, plus `author`, `invitation`, `invitationId` and `invitedVacancyId` (both `null` when `invitation` is `none`, and `invitedVacancyId` is also `null` when the invitation is `accepted` but its vacancy was deleted, so show "vacancy deleted" then; use `invitationId` for a "Cancel invitation" button while `invited`). The CV and cover letter links follow the same rule (404 `File not found` otherwise, also for an unapproved company). Open them inline in a new tab. On the board card, "CV" and "Cover letter" (shown when `hasCv` / `hasCoverLetter` is true) are buttons that open the file the same way, not plain labels, because every card on the board is a publication the company may open.
- No email or phone anywhere on the board or the detail (see Fields). Use skeleton loaders on the board cards.

**Errors:** 404 `Publication not found`, 403 `No permission` (another user's publication), 409 `Publication changed, try again` (edited in another tab at the same moment: reload), 401 `Permission denied` (the account was deleted).

Use skeleton loaders on the lists.

## Invitations (approved companies invite publications; users accept or decline)

An approved company invites a user's publication to one of its own vacancies. The user sees the invitation in their inbox and accepts it (which applies to that vacancy for them) or declines it.

| Route | Who | Body / query | Returns |
|---|---|---|---|
| `POST /publications/:id/invitations` | approved company | `{ vacancyId, message? }` | the invitation |
| `DELETE /invitations/:id` | approved company (sender) | none | the invitation, now `cancelled` (the row is kept) |
| `GET /invitations/sent` | company | `page`, `take`, `status`, `vacancyId` | `{ items, total, page, take }` |
| `GET /invitations/quota` | company | none | `{ used, limit, resetsAt }` |
| `GET /invitations/mine` | user | `page`, `take`, `status`, `vacancyId`, `focus` | `{ items, total, page, take }` |
| `PATCH /invitations/:id/accept` | user (recipient) | none | `{ invitation, application }` |
| `PATCH /invitations/:id/decline` | user (recipient) | none | the invitation |

**Invitation (write responses):** `{ id, status, sends, message, publication, vacancy, company, applicationId, createdAt, respondedAt }`. `status` is `invited`, `accepted`, `declined` or `cancelled` (company side only; the user's inbox never shows cancelled invitations, its `status` filter accepts only the other three, and a cancelled invitation gives the user 404 `Invitation not found`). `sends` is 1, or 2 after inviting again; a re-sent invitation keeps its `id` and `createdAt`, so it stays at its old place in the lists, and after a decline it is `invited` again with `respondedAt: null` (the user's inbox shows it as a new open invitation). `message` is `''` when none. `publication`, `vacancy`, `company` are ids. `applicationId` is set after an accept, and goes back to `null` when the company deletes that vacancy (its applications are deleted with it). `respondedAt` is when the user accepted or declined (`null` before).

**Invite (company).** The Invite button on a board card or the company detail opens a small form: pick one of the company's own vacancies that is published and not expired (from `GET /vacancies/mine?status=published`), and an optional message (max 500 characters and 100 words; show a word counter like the apply form). Show the remaining quota in the form ("3 of 5 invitations left this month"). Errors:
- 403 `Company is not approved`; 403 `No permission` (not the company's vacancy).
- 404 `Publication not found` (no longer on the board), 404 `Vacancy not found`.
- 400 `Only a published vacancy that has not expired can be used for an invitation`.
- 409 `You already invited this publication` (an invitation of this company on this publication is open or accepted).
- 409 `This invitation was declined, choose a different vacancy` (inviting again after a decline with the same vacancy).
- 409 `A publication can be invited at most 2 times` (both sends are used).
- 400 `Monthly invitation limit reached (N). It resets at the start of next month (UTC).`

**Monthly quota.** Each company has a number of invitations per calendar month (UTC): 5 on Pay as you publish (or no plan yet), 25 on Plus, 50 on Elite. `GET /invitations/quota` returns `used` (this month), `limit` and `resetsAt` (the first moment of next month, UTC). Show it on the board and the sent list, and disable Invite when `used >= limit`. A failed invite uses nothing; cancelling an invitation does not give it back, and inviting again after a cancel or decline uses one more.

**Sent invitations (company).** `GET /invitations/sent`, newest first. Item: the invitation above plus `vacancy: { id, title } | null`, `publication: { id, title } | null` (the title as it was when invited) and `publicationAvailable` (true when the company can still open the publication: it is on the board, or the publication is published and not expired and the invitation is `invited`, or `accepted` with an application that is not withdrawn; link the title only then). Offer "Cancel" on `invited` items: `DELETE /invitations/:id` returns the invitation with `status: 'cancelled'`; the item stays in the list as "Cancelled" (400 `Only an invitation that was not answered yet can be cancelled`, 409 `Invitation changed, try again` when the user answered at the same moment: reload). Accepted items link to the vacancy's applicant list with `focus=<applicationId>`, except when `vacancy` is `null` (the vacancy was deleted, and its application with it): show them as "Accepted" without a link.

**Inbox (user).** A new page `/invitations` that loads `GET /invitations/mine`, newest first. The email and the bell open `/invitations?focus=<invitationId>`: send `focus`, show the `page` the response returns, scroll to that item and highlight it (like the applicant list). Item:

```
{
  id, status, message, createdAt, respondedAt,
  publication: { id, title } | null,
  vacancy: { id, title, deadline, status } | null,
  company: { id, companyName, logoUrl, approved },
  application: { id, status, canReapply, submissions } | null
}
```

- `vacancy.status` is `published`, `expired`, `closed` or `unavailable` (same meaning as in "My applications"); link the title only for `published`, `expired`, `closed`. `company.approved: false`: show the "no approved status" warning and the name as plain text.
- `application` is the user's own application on that vacancy, if any (it may come from a normal apply or from this invitation).
- Show Accept and Decline only on `invited` items. Disable Accept (with the reason in a tooltip) when `vacancy.status` is not `published`, when `company.approved` is false, or when `application` is ended (`rejected` or `withdrawn`) and `canReapply` is false.

**Accept.** One confirm window before the call: "Accepting applies to <vacancy> with the CV and cover letter of your publication. Your email and phone number become visible to this company." (the same note as the apply form). When `application` is `rejected` or `withdrawn` and `canReapply` is true, add: "You applied here before and were rejected / withdrew. Accepting uses your only reapply." What accept does:
- No application yet: creates one with copies of the publication's CV and cover letter (whichever exist), no message, `viaInvitation: true`.
- An active application already exists: nothing new is sent; the invitation is just marked accepted.
- An ended application with a reapply left: reapplies with the publication's files; old files are always replaced or removed (there is no "keep previous" option here).
- Response `{ invitation, application }` (application shape as in "Applications"). `invitation` is `null` in the rare case the company cancelled it (or cancelled and re-sent it with another vacancy), or the user declined it, at the same moment; the application still stands (reload the inbox: a re-sent invitation shows as a new open one).
- Errors: 409 `Your publication is under review. You can accept this invitation once it is published again` (publication `pending`), 409 `Your publication was rejected. Edit it and send it for review again to accept this invitation`, 409 `Your publication is closed`, 409 `Your publication has expired. Extend it to accept this invitation`, 400 `This vacancy is closed`, 400 `This vacancy has expired`, 400 `This company is not accepting applications right now`, 409 `You cannot apply to this vacancy again`, 400 `This invitation was already answered`, 403 `No permission`, 404 `Invitation not found`. On any of these the invitation stays `invited`. Rate limit: 5 a minute.

**Decline.** No confirm needed beyond a simple "Decline this invitation?". Final for this vacancy: the company can never invite this publication to the same vacancy again, but it may invite it once more to a different vacancy if it has a send left (a publication is invited at most 2 times by one company, so a second decline is final). The user can still apply to the vacancy normally. Errors: 400 `This invitation was already answered`, 409 `Invitation changed, try again` (also when the company re-sent it with another vacancy meanwhile: reload).

**Deletion.** Deleting a publication, the user account or the company deletes its invitations. Deleting a vacancy keeps its invitations: open (`invited`) ones turn `cancelled`, while `declined`, `cancelled` and `accepted` ones stay, so the decline and the send count still apply; lists then show `vacancy: null`, and an accepted one gets `applicationId: null` (its application was deleted with the vacancy). Closing a vacancy also turns its open (`invited`) invitations `cancelled` (they could never be accepted), and leaves `accepted` and `declined` ones as they are (the applications stay). Neither frees the send that was used. Applications created by an accepted invitation stay like any other application.

Use skeleton loaders on both lists.

## Chatbot (anyone, signed in or not)

A helper window: it searches vacancies or publications, answers questions about the site and gives CV and publication tips. One route.

`POST /chat`, with the `Authorization` header when the user is signed in. Without it, or with a bad or expired token, the visitor counts as anonymous. Body:

```json
{ "messages": [ { "role": "user", "content": "remote React jobs in Tbilisi" } ] }
```

- `messages`: 1 to 12 items, oldest first. `role` is `user` or `assistant`. `content` is 1 to 3000 characters (trimmed), at most 8000 in total. The last item must have role `user` (400 otherwise).
- **The backend stores nothing.** Keep the conversation in component state or `sessionStorage` and send the last 10 messages each time, assistant replies included as plain text. Clear it on sign-in and sign-out so a chat never carries over to another account.
- Answer 200: `{ reply, cards }`. `reply` is plain text (render it as text, never as HTML). `cards` holds the results of the assistant's latest search, up to 10, possibly none; show them under the reply, compact (title, a few facts, a link). When the assistant runs out of time after a search, `reply` is "Here is what I found." and the cards are still there. When the AI service is busy (its free quota is small and shared), the backend still searches with keywords from the message and answers 200 with `reply` "The assistant is busy right now. Here are results that match your message." and cards; show it like any reply.
- Card `type: 'vacancy'`: `id`, `title`, `excerpt`, `category`, `employmentType`, `workMode`, `location`, `salaryMin`, `salaryMax`, `currency`, `deadline`, `company`, `companyName`, `logoUrl`, `companyApproved` (since 2026-12-03). Link to `/vacancies/:id`, use the vacancy card look, the shared salary component and the logo rule. `companyApproved: false`: show the same "This company currently has no approved status" warning as on the vacancy list cards.
- Card `type: 'publication'`: `id`, `title`, `excerpt`, `category`, `employmentTypes`, `workModes`, `locations`, `salaryMin`, `salaryMax`, `currency`, `skills`, `experienceYears`, `author` (`{ id, firstName, lastName, avatarUrl }` or `null`), `invitation` (`none`, `invited`, `accepted`, `declined`, `cancelled`). Same shape as the company board cards; open the publication detail page.
- **Who gets what** (the server decides from the token; send nothing about roles): anonymous visitors and users get vacancy cards, approved companies get publication cards, admins get both. Users and admins also get CV and publication writing tips; every role gets site help. Show the chat button to everyone. Greet a company with "I can find job seekers' publications"; greet a user or visitor with "I can find vacancies and help with your CV".
- Errors: 400 bad body. 429 after more than 5 messages in a minute: show "You are sending messages too fast, wait a moment" and keep the typed text. 429 with `message` `Too many requests today, try again tomorrow` after 30 messages in one UTC day from the same IP (since 2026-12-03): show that message as is, not the "too fast" line, and keep the typed text. `reply` is plain text without Markdown (since 2026-12-03); keep rendering it as text. The message box keeps `maxLength={3000}` and shows a character counter like the application message: "2,950 / 3,000 characters", appearing once the text passes about 2,700 characters and red at 3,000, its space reserved so the layout does not jump; when a paste is cut at 3,000, also show "Only the first 3,000 characters fit" (since 2026-12-03: a longer pasted CV was cut silently). 503 when the AI service is busy or down: `message` is a plain sentence to show as is; keep the typed text so the user can resend.
- A reply takes a few seconds: show a typing indicator, disable send while a request runs, and give up after about 30 seconds (the backend always answers within about 25).
- It cannot see the user's account, applications or files. CV tips work on text the user pastes into the chat.

## Not built yet (do not build screens for these)

A billing history list inside the site (use the portal), Stripe payments for anything except plans, vacancy submits and vacancy extensions.
