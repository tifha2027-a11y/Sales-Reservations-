# Security Specification — Commercial Operations & Personal Assistant

## 1. Data Invariants
1. **Identity & Email Verification**: Every read and write requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **PII Isolation**: User profiles (`/users/{userId}`) contain email and display name and are readable/writable only by `isOwner(userId)` or `isAdmin()`.
3. **Anti-Self-Escalation**: Users creating `/users/{userId}` must set `role == 'member'` and cannot alter `role` on update unless they are `isAdmin()`.
4. **Workspace Master Gate**: Every subcollection under `/workspaces/{workspaceId}` enforces workspace ownership, verified membership, or `isAdmin()`.
5. **Immutable Provenance & Server Timestamps**: `ownerId`, `id`, and `createdAt` cannot change after creation. `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
6. **Path Variable Hardening**: Every single-doc path variable uses `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, `1..128` chars).
7. **Terminal State Locking**: Opportunities in `'Cancelled'` or `'Lost'` and PM Folios in `'Closed'` cannot be modified by non-admins once locked.
8. **Secure List Queries**: Every `allow list` rule evaluates `resource.data.ownerId == request.auth.uid` (or workspace membership / admin) directly in the rule.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write -> `PERMISSION_DENIED`
2. Unverified email admin spoof -> `PERMISSION_DENIED`
3. Self-assigned admin role on `/users/{uid}` -> `PERMISSION_DENIED`
4. Cross-user PII read on `/users/{otherUid}` -> `PERMISSION_DENIED`
5. Shadow field injection on Opportunity create -> `PERMISSION_DENIED`
6. `ownerId` spoofing on PM Folio create -> `PERMISSION_DENIED`
7. ID poisoning with invalid characters -> `PERMISSION_DENIED`
8. Client-forged `createdAt` timestamp -> `PERMISSION_DENIED`
9. Immutable `ownerId` tampering on update -> `PERMISSION_DENIED`
10. Terminal state bypass on Closed PM Folio -> `PERMISSION_DENIED`
11. Oversized string/array exhaustion -> `PERMISSION_DENIED`
12. Unscoped list scraping across another workspace -> `PERMISSION_DENIED`
