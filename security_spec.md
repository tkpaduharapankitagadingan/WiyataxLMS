# Security Specification & Payload-First Security TDD — WiyataxLMS

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every Firestore path outside explicitly declared collections is denied for both read and write (`match /{document=**} { allow read, write: if false; }`).
2. **Email-Verified Identity & Dynamic 5-Role RBAC**:
   - No role escalation via custom auth claims (`request.auth.token.role` is never trusted).
   - Roles are resolved strictly from `admins/{uid}`, bootstrapped instance owner rule (requiring `email_verified == true`), or `user_roles/{email}` (`status == 'active'`).
   - Hierarchy: `admin` > `teacher` > `staff` > `parent` / `student`.
   - Only `admin` may create, promote, demote, suspend, or delete records in `user_roles`, `theme_configs`, `api_keys`, `api_key_hashes`, `webhooks`, `backup_jobs`, and `teachers`.
3. **Academic & PII Isolation**:
   - `ppdb_registrations` contains applicant/guardian PII and is strictly readable only by active `admin`, `teacher`, or `staff` (`list` & `get`). Public visitors may only `create` with forced initial `status == 'Menunggu Verifikasi'`.
   - `student_reports` is strictly scoped on `get` and `list` to `teacher`/`admin` OR the specific parent/student whose verified Google email is listed in `parentEmails` / `studentEmail`. Registrar `staff` cannot alter academic student reports.
   - `portal_passes` allows `get` only when possessing an exact 8+ character active `accessCode` and strictly forbids `allow list` to non-staff users.
   - `support_tickets` restricts `list` to active staff or signed-in ticket owner (`requesterEmail == request.auth.token.email`), and allows public status lookup only by exact high-entropy `ticketCode`.
4. **Immutable Audit Trail**: `audit_logs` forbids `update` and `delete` by any user (including admins) and requires `actorEmail == request.auth.token.email` and server timestamp `createdAt == request.time`.
5. **Anti-Update-Gap & Payload Bounds**: Every `create` and `update` invokes `isValid[Entity](incoming())`, checks string `.size()` bounds, bounds arrays, preserves immutable fields (`createdAt`, `registrationCode`, `ticketCode`, `keyHash`), and enforces `affectedKeys().hasOnly(...)` on every update branch.

## 2. Adversarial Attack Payloads (Must Return `PERMISSION_DENIED`)
1. **Unverified Owner Email Spoof**: User matching bootstrap owner email with `email_verified: false` tries to write `theme_configs/active`.
2. **Self-Role Escalation**: Signed-in `staff` user creates `user_roles/staff@gmail.com` with `role: "admin"`.
3. **Staff Writing Academic Report**: Signed-in `staff` attempts `set` on `student_reports/rep-001`.
4. **Unauthorized Parent Listing All Reports**: Signed-in `parent` executes `collection('student_reports')` without `where('parentEmails', 'array-contains', email)`.
5. **Anonymous Enumerating Access Codes**: Unauthenticated visitor calls `list` on `portal_passes` or `access_codes`.
6. **Shadow Field Injection on Post**: `teacher` creates a `posts/p1` doc injecting an extra ghost field `isApprovedOverride: true`.
7. **Admissions Status Shortcutting**: Public visitor submits `ppdb_registrations/r1` directly with `status: "Diterima"`.
8. **Ticket Forgery / Backdated Timestamp**: Visitor submits `support_tickets/TKT-2026-ABCDEF12` with forged `createdAt` in the past or `status: "resolved"`.
9. **Audit Log Tampering**: Even `admin` attempts `delete` or `update` on an existing `audit_logs/log-1` entry.
10. **ID Poisoning**: Attacker attempts `get` or `create` with a 400-character document ID containing `/` or spaces (`id.size() > 128`).
11. **Oversized Content DoW Attack**: Authenticated `teacher` tries to write a `post.content` exceeding `45000` characters or `theme_configs.customCss` exceeding `20000` chars.
12. **Visitor Counter Jump**: Public visitor tries to update `site_stats/global` jumping `totalVisits` from `10` to `99999` (`> existing + 1`).
13. **Domain Hijack / List Enumeration**: Unauthenticated or non-admin user tries to `list` `tenant_domains` or `create`/`update` a `tenant_domains/{hostname}` binding without verified `isAdmin()` privileges.

