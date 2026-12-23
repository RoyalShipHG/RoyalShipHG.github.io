# Firestore Security Specification (Công ty Hoàng Gia)

## 1. Data Invariants
1. No unauthenticated or unverified user (`request.auth == null` or `email_verified != true`) can read or write any collection.
2. Only authorized users (bootstrapped admin `trungkienkdt@gmail.com` or active users created by an admin in `/users/{uid}`) can read projects, tasks, and team members.
3. Self-privilege escalation is impossible: non-admin users cannot create or update `/users/{uid}` documents or set `role: 'admin'`.
4. Every `Task` must reference an existing `Project` (`exists(/databases/.../projects/$(incoming().projectId))`) on creation.
5. `createdBy` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. Viewer accounts (`role == 'viewer'`) are strictly read-only across all collections.
7. Every document ID must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated read on `/projects` -> `PERMISSION_DENIED`
2. Authenticated but unverified email (`email_verified: false`) read/write on `/tasks` -> `PERMISSION_DENIED`
3. Authenticated outsider (no `/users/{uid}` doc) reading `/projects` -> `PERMISSION_DENIED`
4. Non-admin creating `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`
5. Non-admin updating own `/users/{uid}` to change `role: 'admin'` -> `PERMISSION_DENIED`
6. Non-admin reading another user's `/users/{otherUid}` (PII isolation) -> `PERMISSION_DENIED`
7. Viewer (`role: 'viewer'`) creating or updating a task in `/tasks` -> `PERMISSION_DENIED`
8. Member (`role: 'member'`) deleting a project in `/projects` -> `PERMISSION_DENIED`
9. Shadow field injection (`extraField: true`) on `/tasks` create -> `PERMISSION_DENIED`
10. Task creation referencing non-existent `projectId: "ghost-proj"` -> `PERMISSION_DENIED`
11. Spoofing `createdBy` to another UID during `/projects` create -> `PERMISSION_DENIED`
12. Mutating `createdAt` or providing fake client timestamp (`updatedAt: "2020-01-01"`) -> `PERMISSION_DENIED`
