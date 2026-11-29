# CTU Main Campus Enrollment System

An enrollment demo built with HTML, CSS, JavaScript, Node.js, and Cloud Firestore.

[Open website](https://enrolment247.onrender.com) · [GitHub Pages](https://berlindraft.github.io/enrolment247/)

## Features

- Students can register, choose subjects, track applications, and print approved registration certificates.
- Registrars can review applications, manage students and curriculum, and view reports.

## Quick start

With Node.js 22 or later installed, run `npm start` and open [localhost](http://127.0.0.1:3000). Demo registrar credentials appear on the sign-in screen. The server accepts `HOST` and `PORT` environment variables.

## Data storage

The server reads shared term settings from Firestore through `GET /api/settings`. The static version reads Firestore directly. Update `publicSettings/enrollment` in Firebase project `rinta-ec7c5`, then reload the page. The fields are `schoolYear`, `semester`, `enrollmentOpen`, and `campus`.

Accounts, applications, and curriculum changes use each browser’s local storage. Use sample data for the demo.

## JavaScript topics

Examples come from [app.js](app.js). The factory and singleton snippets show excerpts of their implementations.

### 1. Arrays

Arrays hold available schedule days.

```js
var DAY_POOL = ["MWF", "TTH", "MW", "TH", "S", "MWF", "TTH"];
```

### 2. Objects

`LS_KEYS` groups related storage keys.

```js
// Properties of the LS_KEYS object
LS_KEYS.users;       // "ctu_users"
LS_KEYS.enrollments; // "ctu_enrollments"
```

### 3. Functions

`pick()` returns a random array item.

```js
function pick(arr){
  return arr[Math.floor(Math.random() * arr.length)];
}
```

### 4. Factory

`makeOffering()` creates a new subject offering object for each call.

```js
// Inside makeOffering(programCode, year, sem, row)
return {
  id: uid("off"),
  program: programCode,
  year: year,
  sem: sem,
  code: row[0],
  title: row[1],
  // Additional schedule and capacity fields follow.
};
```

### 5. Variables

Variables store configuration and values that change during execution.

```js
var FIRESTORE_PROJECT = "rinta-ec7c5";
var cloudSettings = null;
```

### 6. Singleton Pattern

`AppState` keeps one state object inside a closure. Every call to `getInstance()` returns the same object within the running app.

```js
// Inside AppState.getInstance()
if(!instance){
  instance = {
    session: lsGet(LS_KEYS.session, null),
    route: "dashboard",
    routeParams: {},
    sidebarOpen: false,
    enrollDraft: null
  };
}
return instance;

// All app actions use this shared state.
var S = AppState.getInstance();
// AppState.getInstance() === S evaluates to true.
```

## Project structure

| File | Purpose |
| --- | --- |
| [index.html](index.html) | Website entry point |
| [styles.css](styles.css) | Layout and print styles |
| [app.js](app.js) | Student and registrar workflows |
| [server.mjs](server.mjs) | Website server and Firestore settings API |
