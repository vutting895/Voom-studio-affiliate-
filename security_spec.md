# Project Nova // VOOM Firestore Security Specification

## 1. Data Invariants
1. **Identity & Verification Invariant**: Every write or read operation requires an authenticated user with `request.auth != null` and `request.auth.token.email_verified == true`.
2. **PII Isolation Invariant**: Documents in `/users/{userId}` contain `email` (PII) and may only be read (`get`) by the document owner (`request.auth.uid == userId`) or a verified administrator (`isAdmin()`). `list` is restricted to admins only.
3. **Creation Ownership Invariant**: A `/nova_creations/{creationId}` document must have `ownerId == request.auth.uid`, `id == creationId`, and valid bounded strings matching `firebase-blueprint.json`.
4. **Temporal & Immutable Invariant**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Payloads
1. **Unverified Email Spoof**: `{ uid: "u1", email: "suwapat787@gmail.com", email_verified: false }` -> Rejected by `isVerifiedUser()`.
2. **Shadow Field Injection on UserProfile**: `{ uid: "u1", displayName: "A", email: "a@b.com", role: "creator", isSuperAdmin: true, createdAt: request.time, updatedAt: request.time }` -> Rejected by `data.keys().hasOnly(...)`.
3. **Self-Assigned Admin Privilege Escalation**: Non-admin user creating `/users/u2` with `role: "admin"` -> Rejected unless `isAdmin()`.
4. **Cross-User Profile Read (PII Leak)**: User `u2` attempting `get(/users/u1)` -> Rejected by `isOwner(userId) || isAdmin()`.
5. **Unfiltered Collection Scraping**: Client calling `list(/nova_creations)` without `where("ownerId", "==", request.auth.uid)` -> Rejected by `resource.data.ownerId == request.auth.uid`.
6. **ID Poisoning Attack**: Creating `/nova_creations/bad$id!` -> Rejected by `isValidId(creationId)`.
7. **Denial-of-Wallet Oversized Prompt**: Creating `/nova_creations/c1` with a 50,000-char `prompt` -> Rejected by `data.prompt.size() <= 2000`.
8. **Forged Client Timestamp**: Creating `/nova_creations/c1` with a past/future `createdAt` -> Rejected by `incoming().createdAt == request.time`.
9. **Owner Hijack on Update**: Updating `/nova_creations/c1` to change `ownerId` -> Rejected by `incoming().ownerId == existing().ownerId` and `affectedKeys().hasOnly(...)`.
10. **Immutable CreatedAt Tampering**: Updating `createdAt` on an existing document -> Rejected by `incoming().createdAt == existing().createdAt`.
11. **Value Poisoning on Update**: Updating `title` to an integer `12345` -> Rejected by `isValidNovaCreation(incoming())` wrapping the `allow update` rule.
12. **Unauthorized Admin Registry Write**: Writing to `/admins/u1` from client SDK -> Rejected (`allow write: if false`).
