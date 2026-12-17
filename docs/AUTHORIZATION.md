# Authorization

Per request: verify JWT (API Gateway) → `GetItem USER#<sub>/PROFILE` with `ConsistentRead` → require `status=ACTIVE` → check role + module → check resource-level rule. Deactivation = DDB status flip (effective next request) + `AdminDisableUser` + `AdminUserGlobalSignOut`.

## Matrix (✓ allowed, R = only if accepted responder / assigned, — denied)

| Capability | ADMIN | COORD (Bloodline) | COORD (Winter) | VOLUNTEER |
|---|---|---|---|---|
| Manage users/roles/modules, org settings, audit logs | ✓ | — | — | — |
| Accelerated escalation timer (demo env only) | ✓ | — | — | — |
| Donor CRUD, consent, CSV import, identity review | ✓ | ✓ | — | — |
| Search donors (masked) / claim donor | ✓ | ✓ | — | R (accepted responder only) |
| Reveal donor phone | after successful claim by claimant, coordinators on case | | | claimant only |
| Camps, blood bank directory | ✓ | ✓ | — | view camps |
| Duty roster edit | ✓ | ✓ | — | declare own availability |
| Register case | ✓ | ✓ | — | ✓ |
| See case summary (non-identifying) | ✓ | ✓ | — | notified volunteers |
| See attendant contact/hospital detail | ✓ | ✓ | — | R |
| Accept/decline | — | ✓ | — | ✓ if notified |
| Verify donation, close case, handle escalation | ✓ | ✓ | — | — |
| Communities/requirements approve, inventory, allocation approve, assign tasks | ✓ | — | ✓ | — |
| Register requirement, view task, update progress | ✓ | — | ✓ | ✓ (own task) |
| Analytics (aggregate only, no contacts) | ✓ | module | module | own history |

Module membership stored on user record: `modules: ["BLOODLINE","WINTER"]`; COORDINATOR is scoped per module.

## State machines
**Case:** `AWAITING_RESPONSE → ACTIVE` (first accept) · `AWAITING_RESPONSE|ACTIVE → FULFILLED` (verified = units) · `AWAITING_RESPONSE|ACTIVE → CLOSED` (coordinator) · `AWAITING_RESPONSE|ACTIVE → CANCELLED`. Terminal: FULFILLED, CLOSED, CANCELLED. `escalated` is an independent boolean. If all accepters withdraw, status stays ACTIVE (coordinator sees "no responders" warning).
**Lock:** (none) → `CALL_LEASE` → `CONFIRMED` → (deleted on verify/withdraw/cancel); `CALL_LEASE` → (deleted on outcome ≠ agreed) or lease expiry → takeover.
**Responder:** PENDING → ACCEPTED|DECLINED; ACCEPTED → WITHDRAWN.
**Requirement:** SUBMITTED → APPROVED|REJECTED → PARTIALLY_FULFILLED → FULFILLED. **Task:** ASSIGNED → ACCEPTED → IN_PROGRESS → COMPLETED|CANCELLED.

## Dashboard boundaries

Only admins see the audit feed. Coordinators see permitted module aggregates. Volunteers use personal history and assigned cases. A registrant may inspect their submitted details, while responder workspace data requires coordinator permission or acceptance. Registry promotion requires recorded consent for future contact.
