# Security Specification — TOHAFA E RAMDAN 2027

## 1. Data Invariants
1. **Strict Admin Write Isolation**: Only a verified administrator (`creatamazing1@gmail.com` with `email_verified == true` or a document in `/admins/{uid}`) may create, update, or delete `/donations/{donationId}` and `/expenses/{expenseId}` records.
2. **Public Read Transparency**: Unauthenticated and non-admin visitors may read approved `/donations` (`isApproved == true`) and `/expenses`, never unapproved donations or `/admins` PII.
3. **Immutable Provenance & Temporal Integrity**: `createdBy` must equal `request.auth.uid` on create and remain immutable on update. `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` is immutable on update and `updatedAt` must equal `request.time`.
4. **Strict Payload Boundaries**: Every string is bounded (`donorName <= 100`, `description <= 300`, `recipientName <= 100`, `purpose <= 300`), dates must match `YYYY-MM-DD`, amounts must be positive numbers `> 0 && <= 10000000`, and donation category must be `'cash'` or `'online'`.
5. **Path Hardening**: All single-document operations enforce `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated donation create -> `PERMISSION_DENIED`
2. Non-admin authenticated user creating a donation -> `PERMISSION_DENIED`
3. Unverified email claiming bootstrapped admin email (`email_verified: false`) -> `PERMISSION_DENIED`
4. Public visitor querying unapproved donations (`list` without `isApproved == true`) -> `PERMISSION_DENIED`
5. Shadow field injection on donation create (`extraField: true`) -> `PERMISSION_DENIED`
6. Negative or zero donation amount (`amount: -500` or `amount: 0`) -> `PERMISSION_DENIED`
7. Invalid category (`category: "crypto"`) -> `PERMISSION_DENIED`
8. Spoofed `createdBy` UID on create -> `PERMISSION_DENIED`
9. Client-supplied fake `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`
10. Modifying immutable `createdAt` or `createdBy` on update -> `PERMISSION_DENIED`
11. Oversized `donorName` (> 100 chars) or invalid document ID (`../bad`) -> `PERMISSION_DENIED`
12. Non-admin reading `/admins/{uid}` PII collection -> `PERMISSION_DENIED`
