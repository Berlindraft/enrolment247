# CTU Main Campus Enrollment System

A browser-based enrollment demo for Cebu Technological University Main Campus. The app uses HTML, CSS, and JavaScript and reads shared academic term settings from Cloud Firestore.

## Features

- **Student portal** — Register a demo account, select subjects, submit and track an enrollment application, and print a Certificate of Registration after approval.
- **Registrar dashboard** — Review applications, manage student records and subject offerings, and view enrollment reports.

## Run locally

1. Clone the repository and run `npm start` from the project directory with Node.js 22 or later.
2. Open [http://127.0.0.1:3000](http://127.0.0.1:3000).
3. Select **Register** to try the student workflow, or use the demo registrar credentials shown on the sign-in screen.

The server uses built-in Node.js modules and reads `HOST` and `PORT` from the environment when set. You can also open `index.html` directly in a modern browser to run the static version.

## Cloud Firestore

The app reads the `publicSettings/enrollment` document in the default database of Firebase project `rinta-ec7c5` when the page loads. When Node.js serves the site, the browser calls `GET /api/settings` and the server reads the document from Firestore. The static version reads it directly from Firestore.

| Field | Firestore type | Purpose |
| --- | --- | --- |
| `schoolYear` | String | Academic year, such as `2026–2027` |
| `semester` | Integer | `1` for first semester, `2` for second semester, or `3` for summer |
| `enrollmentOpen` | Boolean | Whether students can submit applications |
| `campus` | String | Campus name |

Update the shared values in [Firebase Console](https://console.firebase.google.com/project/rinta-ec7c5/firestore/databases/-default-/data/~2FpublicSettings~2Fenrollment), then reload the app. The Firestore rules allow a public read of this document and deny client writes and collection listing. If the request fails, the app uses its local demo settings.

Demo sign-in, student profiles, applications, and curriculum changes use browser storage. Each browser has its own demo data. Use sample data for testing.

## Publish on GitHub Pages

1. Commit and push `index.html`, `styles.css`, and `app.js` to the same branch.
2. In the GitHub repository, open **Settings → Pages** and select **Deploy from a branch**.
3. Select the branch you pushed to and **/(root)**, then save. Open the published URL shown under **Pages** once deployment finishes.

The published site reads the same Firestore document. See [GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Project files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | Page entry point and links to the stylesheet and script |
| [`styles.css`](styles.css) | Layout, component styles, and print styles |
| [`app.js`](app.js) | Student and registrar workflows, browser storage, and the Firestore request |
| [`server.mjs`](server.mjs) | HTTP server and read-only Firestore settings endpoint |
