# SmartBudget Security Specification (Firestore Rules)

## 1. Data Invariants

1. **Identity Isolation (`profiles/{userId}`)**:
   - A profile document ID must match `^[a-zA-Z0-9_\-]+$` (max 128 chars) and equal `data.id`.
   - Only the owner (`userId == request.auth.uid`) or a verified admin (`isAdmin()`) may read or update a profile.
   - `email` is intentionally omitted from profile documents to avoid exposing PII.
   - `createdAt` is locked to `request.time` on create and immutable on update.
2. **Expense Ownership (`expenses/{expenseId}`)**:
   - Every expense must belong to `request.auth.uid` on create (`data.userId == request.auth.uid`).
   - `amount` must be a finite number strictly greater than `0` and at most `1000000000`.
   - `category` must match one of the 13 allowed `ExpenseCategory` strings.
   - `list` queries are strictly filtered by `resource.data.userId == request.auth.uid || isAdmin()`.
   - `id`, `userId`, and `createdAt` are immutable after creation.
3. **Budget History Integrity (`history/{historyId}`)**:
   - Snapshots belong strictly to `request.auth.uid` on create.
   - `expenses` array is strictly bounded to `<= 100` items with validated first-element schema.
   - `list` queries are strictly filtered by `resource.data.userId == request.auth.uid || isAdmin()`.
   - `id`, `userId`, and `createdAt` are immutable after creation.
4. **Admin Marker Lockdown (`admins/{userId}`)**:
   - Client reads and writes are unconditionally denied.
   - Bootstrap admin email (`earthwork2541@gmail.com`) requires `request.auth.token.email_verified == true`.

## 2. Adversarial "Dirty Dozen" Payloads

1. **Spoofed Owner Create (`expenses`)**: `{ "id": "exp_1", "userId": "victim_uid", "category": "อื่นๆ", "amount": 100, "description": "test", "date": "25/12/2569", "createdAt": "<now>" }` -> DENIED (`userId != request.auth.uid`).
2. **Shadow Field Injection (`profiles`)**: `{ "id": "<uid>", "fullName": "User", "salary": 10000, "isAdmin": true, "createdAt": "<now>", "updatedAt": "<now>" }` -> DENIED (`hasOnly` rejects `isAdmin`).
3. **Negative Expense Amount (`expenses`)**: `{ "amount": -500 }` -> DENIED (`amount > 0`).
4. **Zero Expense Amount (`expenses`)**: `{ "amount": 0 }` -> DENIED (`amount > 0`).
5. **Poisoned Document ID (`expenses/../../hack!@#`)**: ID fails `isValidId()` regex -> DENIED.
6. **Oversized Description (`expenses`)**: `description` length > 200 chars -> DENIED.
7. **Invalid Category (`expenses`)**: `{ "category": "ARBITRARY_STRING" }` -> DENIED (`category in allowedCategories`).
8. **Unverified Admin Email Spoof**: Token has `email: "earthwork2541@gmail.com"` and `email_verified: false` -> DENIED (`email_verified == true` required).
9. **Blanket List Scraping (`expenses` / `history` / `profiles`)**: Unfiltered query by non-owner -> DENIED (`resource.data.userId == request.auth.uid`).
10. **Immutable Field Tampering (`expenses` update)**: Attempt to modify `userId` or `createdAt` -> DENIED (`affectedKeys().hasOnly(...)` + equality check).
11. **Unbounded History Array (`history` create)**: `expenses` list length > 100 -> DENIED (`expenses.size() <= 100`).
12. **Client Timestamp Forgery (`profiles` / `expenses` / `history` create)**: Client supplies arbitrary past/future timestamp for `createdAt` -> DENIED (`createdAt == request.time`).
