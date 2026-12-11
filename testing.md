# Tests

# Codewars Leaderboard — Testing Documentation

## 1. Introduction

This document describes how the Codewars Leaderboard project has been tested. It describes what each test in the suite checks and why. The tests use [Jest](https://jestjs.io/) and cover three modules:

- `logic.js`: pure functions for parsing input, normalising API data, and building rankings and messages. Tested with plain inputs and outputs, no mocks.
- `ui.js`: small DOM helpers that fill a `<select>` and a `<tbody>`. Tested with jsdom (a simulated DOM).
- `api.js`: fetching users from the Codewars API. Tested with a mock `fetch` passed in as an argument.

**Total:** 35 tests across 9 `describe` blocks.

## Running the tests

```bash
npm install
npx jest
```

- The `ui` tests call `document.createElement`, so they need a DOM environment. Either add `"testEnvironment": "jsdom"` to the Jest config (Jest 28+ also needs `npm i -D jest-environment-jsdom`), or put `/** @jest-environment jsdom */` at the top of the test file.
- Because the code uses `import`/`export`, Jest must be able to transform ES modules (for example with `babel-jest` and `@babel/preset-env`).
- No test calls the real Codewars API. Every network call is replaced with a mock.

## Test techniques used

- `test.each` runs the same test body over a list of inputs and expected outputs. Each row becomes its own test.
- `jest.fn()` creates a mock function that records how it was called, enabling tests to assert on the arguments (`toHaveBeenCalledWith`) or the call count (`not.toHaveBeenCalled`).
- `mockResolvedValue`, `mockResolvedValueOnce` and `mockRejectedValue` make the mock return a resolved or rejected promise. The `Once` variant answers one call at a time, in order.
- `toEqual` compares values deeply.
  `toMatchObject` checks that an object contains at least the given properties.
  `toContain` checks that a string or array includes a value.

---

## logic.js

### parseUserNames

Turns the raw text from the input box into a clean list of usernames. Six cases are run with `test.each`:

- `'a,b,c'` gives `['a', 'b', 'c']`. Splits on commas.
- `' a , b '` gives `['a', 'b']`. Trims whitespace around names.
- `'a,,b,'` gives `['a', 'b']`. Removes empty entries from doubled or trailing commas.
- `'a,a,b'` gives `['a', 'b']`. Removes duplicates.
- `''` gives `[]`. An empty string returns an empty list.
- `' , , '` gives `[]`. Input made only of separators and spaces gives an empty list.

### normaliseUser

Converts the Codewars API response into a standard format for all users (`username`, `clan`, `overallScore`, `languages`).

- **maps a full API response**: given a user with a clan, an overall score and two languages, the output has the correct `overallScore` and a `languages` array of `{ language, score }` objects.
- **defaults when ranks and clan are missing**: a user with only a `username` gets `clan: null`, `overallScore: 0` and `languages: []` instead of throwing.
- **defaults a language score to 0 when info is missing**: a language whose info is `null` becomes `{ language: 'js', score: 0 }`.

### getAllLanguages

Collects every language that appears across a list of users, for filling the dropdown.

- **returns unique languages, sorted**: two users who share `js` produce `['c', 'js', 'py']`, with no duplicates and in alphabetical order.
- **returns [] for no users**: an empty user list gives an empty array.

### getRankingRows (basic cases)

Builds the table rows `[username, clan, score]` for the chosen option.

- **overall: includes everyone, sorted descending**: with `'overall'`, both users appear and the higher score (`b`, 20) comes first.
- **uses "-" when there is no clan**: a user with `clan: null` shows `-` in the clan column.
- **a language score of 0 is still included**: user `a` has a `js` score of 0 and still appears when ranking `js`, so a zero is not mistaken for "no score".

## getRankingRows (multi-user scenarios)

A second `describe` block runs `getRankingRows` against a larger number of users (4 in total):

- **alice**: clan Dev, overall 500, javascript 120, python 380
- **bob**: no clan, overall 300, javascript 250
- **carol**: clan Ops, overall 900, python 900
- **dave**: no clan, overall 100, javascript 0

Tests:

- **ranks users by language score, highest first**: for `javascript` the order is bob (250), alice (120), dave (0). Ranking uses the language score, not the overall score (alice's overall is higher than bob's).
- **rows contain username, clan and the language score**: the full rows are `['bob', '-', 250]`, `['alice', 'Dev', 120]` and `['dave', '-', 0]`, so the score column shows the language score and a missing clan becomes `-`.
- **excludes users who have no score in that language**: carol has no `javascript` entry, so she is not listed.
- **includes users with a score of 0**: dave has a `javascript` score of 0 and is still listed.
- **ranking differs per language**: for `python` the order is carol (900) then alice (380), and bob and dave are absent because they have no score in `python`.

### buildResultsMessage

Builds the summary text shown above the table. It takes the number of users found and an object of `invalidNames`, `unprocessedNames` and `failedNames`. In the tests, `none` means all three lists are empty.

User count (three cases with `test.each`):

- `0` gives `No users found.`
- `1` gives `1 user found.` (singular)
- `3` gives `3 users found.` (plural)

Invalid usernames:

- **one invalid name**: produces `bad is an invalid username`.
- **two invalid names**: produces `a and b are invalid usernames`.
- **three invalid names use commas and "and"**: produces `a, b and c are invalid usernames`.

Other problems:

- **unprocessed and failed names are reported**: a rate-limited name appears as `z: HTTP 429`, and a failed name appears in `Failed to fetch these names: q`.

---

## ui.js

These tests build a real `<select>` or `<tbody>` element in jsdom and inspect the result.

- **populateDropDown puts "overall" first**: "overall" is always the default score shown.
- **populateTable replaces previous rows**: old results are cleared rather than appended to.

---

## api.js

Two helpers build mock responses:

- `ok(body)` is a successful response whose `json()` returns `body`.
- `fail(status)` is an unsuccessful response with the given HTTP status.

Each test passes a `jest.fn()` as the `fetch` argument, so nothing touches the network.

### fetchUser

Fetches one user and throws on failure.

- **encodes the username in the URL**: `'a b/c'` is requested as `https://www.codewars.com/api/v1/users/a%20b%2Fc`, so special characters can't break the URL.
- **returns parsed JSON on success**: a successful response returns valid usernames.
- **throws an error carrying the HTTP status**: a 404 response rejects with message `HTTP 404` and a `status` of `404`, which `fetchUsers` uses to categorise the failure.

### fetchUsers

Fetches many users and sorts each outcome into an object and sorted by category: `fetchedUsers`, `invalidNames` or `failedNames`.

- **empty list makes no calls**: with no usernames, `fetch` is never called and `fetchedUsers` is empty.
- **sorts outcomes into the correct categories**: a success, a 404 and a 500 land in `fetchedUsers`, `invalidNames` and `failedNames` respectively. `mockResolvedValueOnce` supplies one response per call, in order.
- **network error (fetch rejects) goes to failedNames**: if `fetch` itself rejects (offline, CORS), the name is recorded as failed instead of crashing.
- **invalid JSON goes to failedNames**: if the response is ok but `json()` throws, the name is also recorded as failed.
