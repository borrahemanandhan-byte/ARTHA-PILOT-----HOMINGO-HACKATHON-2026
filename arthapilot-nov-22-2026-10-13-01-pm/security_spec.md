# ArthaPilot Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Multi-Tenant PII Isolation**: Every workspace profile (`/users/{userId}`) and all financial subcollections (`transactions`, `invoices`, `customers`, `products`, `recurringItems`, `loans`, `loanScenarios`) contain sensitive business PII and financial ledgers. Read and write access is strictly limited to the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Master Gate Relational Sync**: No subcollection document may be created or updated unless the parent `/users/{userId}` workspace document exists (`exists(/databases/$(database)/documents/users/$(userId))`).
3. **Immutable Identity & Temporal Integrity**: `ownerId` must always equal `request.auth.uid` and `userId` and is immutable on update. `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on both create and update.
4. **No Shadow Fields / Bounded Sizes**: Every `create` verifies both `hasAll(...)` and `hasOnly(...)`; every `update` uses action-based `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`. Every string has an explicit `.size()` bound, every array is strictly bounded (`financialGoals <= 10`, `items <= 50`), and every single-document ID passes `isValidId()`.
5. **Terminal Paid Invoice Guard**: Once an invoice transitions to `status == 'Paid'`, client updates cannot revert or alter its settled financial fields.
6. **Secure List Queries**: Every `allow list` explicitly evaluates `resource.data.ownerId == request.auth.uid` with zero `get()`/`exists()` reads inside `list`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Tenant PII Read**: User B attempts `get(/users/userA)` -> DENIED (`isOwner(userId)` fails).
2. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/users/{uid}` -> DENIED (`isVerified()` fails).
3. **Identity Spoofing on Create**: User A creates `/users/userA/transactions/tx1` with `ownerId: "userB"` -> DENIED (`incoming().ownerId == request.auth.uid` fails).
4. **Shadow Field Injection**: User A creates transaction with extra ghost key `"isAdmin": true` -> DENIED (`hasOnly(...)` fails).
5. **Immutable Owner Tampering**: User A updates `/users/userA/transactions/tx1` changing `ownerId` -> DENIED (`affectedKeys().hasOnly(...)` & immutability fails).
6. **Client Timestamp Forgery**: User A creates transaction with client-supplied past `createdAt` instead of `request.time` -> DENIED (`incoming().createdAt == request.time` fails).
7. **ID Poisoning Attack**: User A writes `/users/userA/transactions/bad..id$with%20junk` -> DENIED (`isValidId()` regex fails).
8. **Denial-of-Wallet Payload Bloat**: User A writes transaction with 500KB `description` string -> DENIED (`description.size() <= 240` fails).
9. **Unbounded Array Injection**: User A writes invoice with 60 line items or workspace with 25 `financialGoals` -> DENIED (`.size() <= 50` / `.size() <= 10` fails).
10. **Value Poisoning on Update**: User A updates transaction `amount` to `-500` or `"hacked"` -> DENIED (`isValidTransaction(incoming())` enforces `amount is number && amount > 0`).
11. **Terminal State Violation**: User A tries to edit amount/status on an invoice already in `status == 'Paid'` -> DENIED (`existing().status != 'Paid'` gate fails).
12. **Orphaned Subcollection Write**: User A creates `/users/userA/transactions/tx1` before parent `/users/userA` exists -> DENIED (Master Gate `exists(/databases/$(database)/documents/users/$(userId))` fails).
