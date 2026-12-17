# Code0 Development Activity Log

Use this file to record **3–5 real development activities** where you used the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) while reviewing, extending, debugging, or testing ShelfLife.

> **Important:** Only record sessions you actually ran in VS Code with Code0. Keep the verification notes concrete so you can explain every line during evaluation.

---

### Activity 1: Schema & Household Scoping Review
- **Goal:** Verify household isolation, schema indexes, and the 90-day TTL index on `consumedAt`.
- **Prompt given:**
  ```text
  CONTEXT: ShelfLife MERN app (server/src/models/User.js, Household.js, Item.js, Recipe.js).
  TASK: Review these Mongoose schemas for index coverage, household scoping risks, and the TTL index on consumedAt. List issues before changing anything.
  CONSTRAINTS: Do not add extra libraries.
  OUTPUT: Findings and specific schema/index recommendations.
  ```
- **What Code0 produced:** `[TODO: Paste or summarize Code0's response]`
- **What I verified independently:** `[TODO: Note how you verified every Item query filters by req.user.household and confirmed consumedAt is only set when status becomes Eaten/Wasted]`
- **What I changed / rejected and why:** `[TODO: Note what you kept, modified, or rejected]`
- **Outcome:** `[TODO: Final result]`

---

### Activity 2: Atomic Claim Endpoint & Race Condition Check
- **Goal:** Generate/review `PATCH /api/items/:id/claim` and verify concurrent claims behave safely.
- **Prompt given:**
  ```text
  CONTEXT: ShelfLife Express/Mongoose backend (server/src/services/itemService.js).
  TASK: Implement PATCH /api/items/:id/claim using one atomic findOneAndUpdate with filter {_id, household, claimedBy: null, status in [Fresh, Use soon]}. Distinguish 404 vs 409 when nothing matches, and support { shared: true }.
  CONSTRAINTS: Thin controllers, AppError + asyncHandler, no read-then-write race window.
  OUTPUT: Service/controller code and explanation of why it is race-safe.
  ```
- **What Code0 produced:** `[TODO: Paste or summarize Code0's response]`
- **What I verified independently:** `[TODO: Note firing two simultaneous requests / running tests/claim.test.js and confirming exactly one 200 and one 409]`
- **What I changed / rejected and why:** `[TODO: Note any adjustments]`
- **Outcome:** `[TODO: Final result]`

---

### Activity 3: Recipe Suggestion Aggregation Pipeline
- **Goal:** Rank recipes by pantry match ratio weighted toward ingredients expiring within 3 days.
- **Prompt given:**
  ```text
  CONTEXT: ShelfLife MongoDB aggregation in server/src/services/recipeService.js.
  TASK: Build GET /api/recipes/suggestions to match household active, unclaimed (or claimed-by-me) items case-insensitively against Recipe.ingredients, compute matchRatio and urgencyBonus (items expiring <= 3 days), sort by score, and return missingIngredients.
  CONSTRAINTS: Single aggregation pipeline on Recipe; explain each stage and provide a hand-computed check.
  OUTPUT: Pipeline stages + expected scores on seed data.
  ```
- **What Code0 produced:** `[TODO: Paste or summarize Code0's response]`
- **What I verified independently:** `[TODO: Note hand-checking seed items against Masala Omelette / Palak Paneer and running tests/recipes-report.test.js]`
- **What I changed / rejected and why:** `[TODO: Note any fixes, e.g., case sensitivity or preserving ingredient order]`
- **Outcome:** `[TODO: Final result]`

---

### Activity 4: Expiry Date & Timezone Debugging
- **Goal:** Ensure expiry calculations (`daysLeft`, `statusForExpiry`, `runExpiryUpdate`) do not shift by a day due to UTC vs local timezone offsets.
- **Prompt given:**
  ```text
  CONTEXT: ShelfLife date utilities in server/src/utils/dates.js and server/src/jobs/expiryJob.js.
  TASK: Audit how YYYY-MM-DD expiry dates are stored and compared against "today" in APP_TIMEZONE (Asia/Kolkata). Identify any off-by-one day bugs across timezones.
  CONSTRAINTS: Pure Node/Intl APIs, no external date libraries.
  OUTPUT: Bug explanation and verified UTC-midnight comparison helpers.
  ```
- **What Code0 produced:** `[TODO: Paste or summarize Code0's response]`
- **What I verified independently:** `[TODO: Note testing midnight boundaries in tests/expiry.test.js and client/src/utils/radar.test.js]`
- **What I changed / rejected and why:** `[TODO: Note what you changed]`
- **Outcome:** `[TODO: Final result]`

---

### Activity 5: Jest + Supertest Integration & Concurrency Testing
- **Goal:** Validate auth, cross-household isolation, and concurrent claims in automated tests.
- **Prompt given:**
  ```text
  CONTEXT: ShelfLife server/tests using Jest, Supertest, and mongodb-memory-server.
  TASK: Write independent tests covering auth, Zod validation errors, cross-household 404 isolation, and a Promise.all concurrency test for claiming the same item.
  CONSTRAINTS: Use in-memory MongoDB; clean up collections between tests.
  OUTPUT: Test files and instructions to confirm tests fail when guards are removed.
  ```
- **What Code0 produced:** `[TODO: Paste or summarize Code0's response]`
- **What I verified independently:** `[TODO: Note temporarily breaking a guard or filter to confirm tests fail, then restoring it and running npm test]`
- **What I changed / rejected and why:** `[TODO: Note any test improvements]`
- **Outcome:** `[TODO: Final result]`
