# ScholarSetu V1

ScholarSetu is a local demo that helps students explore scholarships, check preliminary eligibility, organize documents, and follow a practice application from draft through administrative review.

## Features

- Browse five scholarship schemes, see preliminary eligibility and recommendations based on a saved student profile, and revisit cached public scheme pages in a supported browser.
- Create a student account, maintain an authenticated document wallet, and track demo application drafts, readiness checks, submission snapshots, and review history.
- Use JAGO in English, Hindi, or Hinglish for eligibility explanations, recovery plans, and read-only what-if scenarios.
- View in-app reminders for deadlines and incomplete steps. Administrators can review demo applications and documents and identify students who may need help completing an application.

## Tech stack

The frontend uses React, Vite, Tailwind CSS, and React Router. The backend uses Node.js, Express, MongoDB, and Mongoose. Authentication uses signed JWTs and bcrypt password hashes. Multer handles uploads, and the Node.js test runner covers frontend and backend behavior.

## Local setup

Use Node.js 24 with npm and a local MongoDB instance. Use a local replica set for the demo submission flow.

From the project root in PowerShell, install the locked dependencies and create local configuration files.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

In `backend/.env`, set `MONGO_URI` to your local development database and replace the `JWT_SECRET` placeholder with a unique random value of at least 32 characters. This command generates a suitable value.

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Start the API and frontend in separate terminals from the project root.

```powershell
npm.cmd --prefix backend run dev
```

```powershell
npm.cmd --prefix frontend run dev
```

Open `http://localhost:5173`. The default API URL is `http://localhost:5000/api`, and `/api/health` reports the database connection status.

For local administrator review, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the shell and run `npm.cmd --prefix backend run create-admin` against your development database. The password must be at least 12 characters and at most 72 UTF-8 bytes.

## Tests

The handoff cites **115 passing tests**. A fresh `node --test` run from this source snapshot produced **64 passes, 11 skips, and zero failures**. The 115-pass result has yet to be reproduced from this snapshot.

Set `SCHOLARSETU_TEST_LOCAL_MONGO=1` to enable MongoDB integrations against a disposable database on `127.0.0.1:27017`. Set `SCHOLARSETU_TEST_REPLICA_PORT` to a local replica-set port to enable the transaction tests. Run the JAGO browser test separately with `node --test frontend/tests/jago-language.browser.mjs` after configuring its browser dependencies. [Integration and browser test details](backend/READINESS.md)

## Verification and limitations

- Simulated certificate verification matches student details against synthetic ST, PVTG, and income certificate records. Manual review is part of the demo. Use synthetic documents, since these flows do not establish authenticity or check official records.
- Eligibility and readiness are preliminary. Scheme providers determine official eligibility, deadlines, and awards. Submissions and administrative decisions are internal to ScholarSetu, with no government portal integration.
- Transaction-capable MongoDB is required for demo submission. Submission snapshots retain document metadata, while uploaded files are stored on the local API filesystem.
- Reminders are shown in the app. JAGO's student barrier report supports administrative review and sends no outreach. Offline access covers cached public scholarship pages and requires a production build served in a secure browser context.
