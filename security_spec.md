# AMIGO1 Firestore Security Specification

## Phase 0 — Data Invariants
1. **Strict Ownership & PII Isolation**: `/users/{userId}/private/profile` is readable (`get`) and writable (`create`, `update`) solely by the authenticated owner whose `request.auth.uid == userId` AND whose email is verified (`request.auth.token.email_verified == true`).
2. **No Blanket Reads / No Listing**: `allow list` is explicitly `false`; there is no collection-wide listing or cross-user lookup.
3. **Strict Schema & No Shadow Fields**: On `create`, only the exact documented keys (`uid`, `email`, `fullName`, `phone`, `postalCode`, optional `postalAddress`, `createdAt`, `updatedAt`) are allowed. On `update`, only `fullName`, `phone`, `postalCode`, `postalAddress`, and `updatedAt` may change.
4. **Immutable Identity & Timestamps**: `uid`, `email`, and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create & update) must equal `request.time`.
5. **Path Variable & Length Hardening**: `userId` must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`. Every string field has strict `minLength`/`maxLength` and format regex checks synchronized with `firebase-blueprint.json`.

## The "Dirty Dozen" Adversarial Payloads (all MUST yield `PERMISSION_DENIED`)
1. **Unauthenticated read/write**: Request without `request.auth` to `/users/alice/private/profile`.
2. **Cross-user PII read**: Signed-in `bob` attempting `get` on `/users/alice/private/profile`.
3. **Cross-user write**: Signed-in `bob` attempting `create`/`update` on `/users/alice/private/profile`.
4. **Unverified email spoof**: `request.auth.uid == "alice"` with `email_verified == false`.
5. **Identity spoofing on create**: `alice` creating profile with `{ "uid": "bob", ... }`.
6. **Email spoofing on create**: `alice` creating profile with `email` different from `request.auth.token.email`.
7. **Shadow/Ghost field injection**: `alice` sending `{ ..., "isAdmin": true, "role": "owner" }` on create or update.
8. **Immutable field tampering on update**: `alice` modifying `uid`, `email`, or `createdAt` on update.
9. **Client timestamp forgery**: Sending a hardcoded timestamp instead of `request.time` for `createdAt` or `updatedAt`.
10. **Value poisoning / oversized string**: Sending a 5,000-character `fullName` or `postalAddress`, or non-string `phone`.
11. **Invalid format injection**: Sending `phone: "drop table;"` or `postalCode: "<script>"` failing regex guards.
12. **Collection listing / invalid docId**: Attempting `list` on `/users/alice/private` or writing to `/users/alice/private/other_doc` or an invalid `userId` containing spaces/dots.
