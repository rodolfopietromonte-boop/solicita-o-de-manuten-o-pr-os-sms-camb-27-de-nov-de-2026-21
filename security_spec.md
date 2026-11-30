# Security Specification — Maintenance Status Management (Firestore)

## 1. Data Invariants

1. **Default-Deny Catch-All**: Every path not explicitly matched under `/databases/{database}/documents` is strictly denied (`allow read, write: if false`).
2. **Verified Identity Required**: All Firestore reads and writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Path ID Hardening**: All document IDs (`adminId`, `memberId`, `auditId`) must match `^[a-zA-Z0-9_-]+$` and have length between 1 and 128.
4. **Master & Admin Isolation (Anti-Privilege Escalation)**:
   - Only the verified master admin (`manutencaosaude@cambe.pr.gov.br` with `email_verified == true`) can bootstrap `/admins/{uid}` or promote/remove other admins or staff members.
   - Regular users cannot self-assign `role: "master"` or `role: "admin"` in `/admins/{uid}` or `/staff_members/{memberId}`.
5. **PII Isolation**: `staff_members` and `admins` contain email addresses and names; `get` and `list` are strictly restricted to `isAdmin()` or the exact document owner (`request.auth.uid == adminId` / `resource.data.email == request.auth.token.email`). Blanket `allow read: if isSignedIn();` is forbidden.
6. **Immutable Audit Trail**: `status_audits` records must bind `updatedByUid == request.auth.uid`, enforce `createdAt == request.time`, validate `protocol` (`^OS-[0-9]{4}-[0-9]{4,6}$`), `status` enum, and string lengths; `update` and `delete` are permanently denied.
7. **Server Timestamp Integrity**: Every `create` enforces `createdAt == request.time`, and every `update` enforces `updatedAt == request.time` and immutability of `createdAt` and creator IDs.

## 2. The "Dirty Dozen" Attack Payloads

1. **Unauthenticated Write to `status_audits`**: Anonymous/unauthenticated client attempts `create` on `/status_audits/evt1`. Must return `PERMISSION_DENIED`.
2. **Unverified Email Spoofing on `admins`**: Authenticated user with `email: "manutencaosaude@cambe.pr.gov.br"` and `email_verified: false` attempts `create` on `/admins/spoofUid`. Must return `PERMISSION_DENIED`.
3. **Privilege Escalation Self-Admin**: Non-master verified user (`tech@cambe.pr.gov.br`) attempts `create` on `/admins/techUid` with `role: "master"`. Must return `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection on `staff_members`**: Verified master sends `create` on `/staff_members/m1` with extra ghost field `isSuperRoot: true`. Must return `PERMISSION_DENIED` (`hasOnly` rejection).
5. **Path ID Poisoning**: Master sends `create` on `/staff_members/invalid$id..1500chars` with invalid characters or length > 128. Must return `PERMISSION_DENIED` (`isValidId` rejection).
6. **PII Blanket Read on `staff_members`**: Verified non-admin user attempts `get` on `/staff_members/otherMember` or `list` on `/staff_members`. Must return `PERMISSION_DENIED`.
7. **Fake Timestamp Forgery**: Verified admin attempts `create` on `/status_audits/a1` with backdated client `createdAt` instead of `request.time`. Must return `PERMISSION_DENIED`.
8. **Identity Spoofing in `status_audits`**: Verified user `uidA` attempts `create` on `/status_audits/a2` setting `updatedByUid: "uidB"`. Must return `PERMISSION_DENIED`.
9. **Audit Log Tampering**: Verified master attempts `update` or `delete` on `/status_audits/a1` to alter history. Must return `PERMISSION_DENIED`.
10. **Invalid Status Enum Injection**: Verified admin attempts `create` on `/status_audits/a3` with `status: "Hackeada"`. Must return `PERMISSION_DENIED`.
11. **Value Poisoning / Oversized String**: Verified admin attempts `create` on `/status_audits/a4` with `note` > 500 characters or `note: 12345` (non-string). Must return `PERMISSION_DENIED`.
12. **Immutable Field Mutation on `staff_members`**: Verified master attempts `update` on `/staff_members/m1` changing `addedByUid` or `createdAt`. Must return `PERMISSION_DENIED`.
