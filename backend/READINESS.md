# Demo application readiness

`GET /api/applications/:id/readiness` reads the profile and wallet for the signed-in student's owned application. It does not write an application or a submission snapshot.

The score is **round(100 × passed checks ÷ total checks)**. Draft status, profile completeness, preliminary scheme scope, and the current-scholarship declaration each count once. Each required demo document adds one check and passes only with wallet status `verified` and an accepted demo method. All checks have equal weight. `canSubmit` checks each mandatory result independently of the score.

The documented checklist in `config/demoReadiness.js` is a ScholarSetu demonstration policy. An existing or unanswered scholarship declaration blocks demo readiness. Explicit scope mismatches in non-historical rules can also block the demo. Historical rules, possible exceptions, and outstanding external checks remain advisory. Missing scheme-specific inputs are reported separately from required base profile fields.

Manual demo review and simulated certificate matching do not establish authenticity. A score of 100 can still have unresolved official checks.

## Demo submission

`POST /api/applications/:id/submit` accepts an empty request. The server recalculates readiness from the saved profile and wallet. A blocked draft returns `422` with readiness details. A draft that passes returns `200` with the submission timestamp and saved snapshot, including unresolved eligibility checks. A repeated or competing submission returns `409`.

Submission requires a transaction-capable MongoDB replica set or sharded cluster. Inside the transaction, the server takes write locks on the exact profile and document records used for readiness. It does this by setting an internal submission marker without changing their public timestamps. A conflicting edit or replacement forces the transaction to retry against fresh evidence. The draft-to-submitted transition, snapshot, and history update commit together. The endpoint returns `503` when transactions are unavailable and provides no standalone fallback.

Snapshots capture metadata only. Later profile edits and wallet replacements do not update submitted snapshots. A snapshot identifies the upload version, but it does not retain a copy of the file. Submission is internal to ScholarSetu and does not contact a government portal.

Set `SCHOLARSETU_TEST_REPLICA_PORT` to the port of a local test replica set to run `node --test backend/tests/applicationSubmission.test.js` from the repository root. The test uses loopback, creates a randomly named database, and drops it afterward.

## JAGO silent student detection

`GET /api/admin/jago/silent-students` requires an authenticated account with the current administrator role. It reads the live student accounts, profiles, wallets, and demo applications. A response lists student IDs and scheme-specific barriers with suggested student actions. The service does not send outreach or update records.

All query parameters are optional.

| Parameter | Meaning |
| --- | --- |
| `scholarshipId` | A supported scholarship ID. The default includes all supported scholarships. |
| `cycleId` | The current ScholarSetu demo cycle. |
| `reason` | `potentially_eligible_without_application`, `incomplete_profile`, `missing_documents`, `rejected_documents`, or `inactive_draft`. |
| `inactivityDays` | An integer from 1 to 365. Defaults to `JAGO_DRAFT_INACTIVITY_DAYS`, or 30 days if the setting is absent. |
| `limit` | Page size from 1 to 100. The default is 25. |
| `offset` | Number of matching rows to skip. The default is 0. |

A potential match requires an affirmative preliminary result or matching outcomes on current scope criteria while other checks need verification. A missing profile or missing scope answers can produce an incomplete-profile signal. Document barriers are evaluated for potential matches or existing drafts. An inactive draft uses the saved application update timestamp, with the creation timestamp as a fallback. The cutoff is inclusive and represents elapsed 24-hour periods in the demo. Applications beyond the draft stage are excluded from the report.

The summary counts filtered student-scholarship pairs, unique students, and pairs by reason before pagination. A pair can have multiple reasons. Results are sorted by student ID and then scholarship ID. Use `pagination.nextOffset` to fetch the next page. The report is evaluated live on each request, so updates can change counts or page boundaries. Precise summary counts require a batched scan of student records.

## JAGO scholarship decision simulator

`POST /api/jago/simulate` requires a signed-in student account with a saved student profile. The request must supply at least one profile change or assumed document. JAGO recognizes what-if prompts through `POST /api/jago/query` and directs callers to this structured endpoint for input.

```json
{
  "language": "en",
  "profileChanges": {
    "familyIncome": 200000,
    "educationLevel": "Undergraduate",
    "receivesScholarship": "No"
  },
  "assumeVerifiedDocuments": ["Income Certificate"]
}
```

`language` supports `en`, `hi`, and `hinglish`. The response summary and recommended actions use the selected language. Criterion details retain the existing eligibility engine's wording. Profile changes accept the three fields shown above plus `course`, `studyAbroad`, `preMatricSchool`, `topClassCourse`, `fellowshipResearch`, `fellowshipQualifications`, `overseasQualifications`, and `postMatricConfirmed`. Values use the profile model's types and choices. Document assumptions accept distinct names from the demo checklist.

The report compares all five schemes using the same saved profile and wallet snapshot for both evaluations. Document assumptions affect demo readiness only and appear as `assumed_verified`. If family income, education level, or course changes, the simulated Post-Matric confirmation needs to be checked again unless the request explicitly supplies a new confirmation.

Each scheme reports the preliminary eligibility outcomes, changed criteria, document checks, and remaining hypothetical barriers. A current-cycle draft also gets before-and-after readiness scores and demo submission checks. Recommendations use saved evidence. Submitted and final demo applications receive status guidance. The simulation is read-only, and official eligibility and awards are determined by the scheme provider.

Invalid assumptions return `400`. A student without a saved profile receives `409` with a link to the profile page.

## JAGO explainable scholarship decisions

Send a request such as `{"message":"Explain my Post-Matric eligibility","language":"en"}` to the student-only `POST /api/jago/query` endpoint. JAGO asks the student to choose a scheme when the message does not identify one.

The `explain_decision` response reports preliminary eligibility from the saved profile, including matched and failed criteria, missing fields, and official conditions to confirm. Each criterion includes its purpose, evaluated outcome, and cited guidance. Alternatives use the same profile and carry their own preliminary results and references.

Demo readiness, the link to run a separate hypothetical scenario, and any recorded current-cycle administrative decision have separate fields. The explanation uses the current rules version and also reports the submitted version when a saved snapshot provides it.

JAGO responses include a presentation key and language-independent criterion identifiers and outcomes. The chatbot uses its shared English, Hindi, and Hinglish dictionaries to render existing responses in the selected language without repeating requests. Source URLs, rule versions, decisions, and numeric values remain in the original response data. Questions outside the supported translation templates and free-form review notes are displayed with their original wording.

Run `node --test frontend/tests/jago-language.browser.mjs` from the repository root with local MongoDB on `127.0.0.1:27017`. The browser test uses a disposable database and starts its own loopback API and frontend. Provide Playwright Core through `frontend/node_modules` or set `JAGO_PLAYWRIGHT_MODULE` to the absolute path of its `index.mjs`. Set `JAGO_CHROMIUM_PATH` to a local Chromium or Chrome executable when using an installed browser.
