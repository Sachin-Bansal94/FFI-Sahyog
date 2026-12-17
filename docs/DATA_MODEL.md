# Data Model — single table `Sahayog` (on-demand, PITR on, SSE)

Decision: single table is kept because every access pattern below is a key lookup or one GSI query, and all cross-entity invariants need transactions (single table keeps them in one place). Two GSIs. See DECISIONS D-002.

Keys: `PK`, `SK`. GSI1: `GSI1PK`,`GSI1SK`. GSI2: `GSI2PK`,`GSI2SK`. GSIs are eventually consistent → NEVER used for authorization or concurrency decisions.

## Items

| Entity | PK | SK | GSI1 | GSI2 | Notes |
|---|---|---|---|---|---|
| User | `USER#<sub>` | `PROFILE` | `ROLE#<role>` / `<name>` | `STATUS#<status>` / email | role, status, modules[], version |
| Admin counter | `ORG` | `ADMINCOUNT` | | | `activeAdmins`; guard for last-admin invariant |
| Org settings | `ORG` | `SETTINGS` | | | escalationMinutes, leaseMinutes, intervals |
| Duty | `DUTY#<yyyy-mm-dd>` | `<period>#<userId>` | `USER#<id>` / `<date>` | | IST dates; role PRIMARY/BACKUP |
| Donor | `DONOR#<id>` | `PROFILE` | `BG#<group>` / `<availability>#<id>` | `CAT#<category>` / `<id>` | phone encrypted; `phoneHmac` |
| Donor identity | `IDENT#<hmac>` | `MAP#<donorId>` | | | Query PK → candidates; >1 or ambiguous ⇒ review queue |
| Identity review | `REVIEW` | `<ts>#<id>` | | | coordinator queue |
| Donation | `DONOR#<id>` | `DON#<sourceKey>` | `CAMP#<campId>` / `<donorId>` | | `sourceKey` = `camp:<campId>` or `case:<claimId>` → conditional put gives idempotency |
| Camp | `CAMP#<id>` | `META` | `CAMPS` / `<date>` | | |
| Case | `CASE#<id>` | `META` | `CSTATUS#<status>` / `<requiredBy>` | `ESC#<0/1>`/`<deadline>` for overdue sweep | units, confirmed, verified, acceptedCount, escalated, version |
| Responder | `CASE#<id>` | `RESP#<userId>` | `USER#<id>` / `RESP#<caseId>` | | PENDING/ACCEPTED/DECLINED/WITHDRAWN |
| Case-donor claim | `CASE#<id>` | `CD#<donorId>#<claimId>` | | | state, outcome, volunteer |
| **Donor lock (global)** | `DLOCK#<donorId>` | `LOCK` | `LOCKCASE#<caseId>` / `<donorId>` | | state CALL_LEASE\|CONFIRMED, caseId, volunteerId, claimId, leaseExpiresAt, version |
| Activity | `CASE#<id>` | `ACT#<ts>#<n>` | | | timeline |
| Notification | `USER#<id>` | `NOTIF#<ts>#<eventId>` | | | `eventId` deterministic ⇒ idempotent |
| Idempotency | `IDEMP#<key>` | `v1` | | | escalation, verification, import rows; TTL cleanup only |
| Outbox | `OUTBOX#<eventId>` | `v1` | `OBX#<status>` / `<nextAttempt>` | | status PENDING/SENT/FAILED, attempts |
| Blood bank | `BBANK#<id>` | `META` | `BBANKS`/`<name>` | | |
| Bank contact | `CASE#<id>` | `BB#<ts>#<bankId>` | | | |
| Audit | `AUDIT#<yyyy-mm>` | `<ts>#<id>` | | | |
| Community | `COMM#<id>` | `META` | `COMMS`/`<name>` | | aggregate counts only |
| Requirement | `COMM#<id>` | `REQ#<id>` | `REQSTATUS#<status>` / `<requiredBy>` | | |
| Inventory | `INV#<cat>#<size>#<cond>` | `STOCK` | `INVS` / key | | available, reserved, distributed, damaged, version |
| Inv. movement | `INV#...` | `MOV#<ts>#<id>` | | | append-only |
| Dist. task | `TASK#<id>` | `META` | `TSTATUS#<status>`/`<id>` | `USER#<assignee>`/`TASK#<id>` | |
| Drive | `DRIVE#<id>` | `META` | | | |

## Key transactions (all `TransactWriteItems`, retry-safe)

1. **Claim donor** (call lease): Update case-META condition `status IN (AWAITING_RESPONSE,ACTIVE)` (no-op touch, version check) + Put `DLOCK#d/LOCK` with condition `attribute_not_exists(PK) OR (state = CALL_LEASE AND leaseExpiresAt < :now)` + Put `CD#` record (new `claimId`) + Check responder item `status=ACCEPTED` + Check donor `optOut=false`, `consent=true`, cooldown `< :now`. Expired lease takeover overwrites with new `claimId`; all later writes from the old owner condition on `claimId = :mine`.
2. **Confirm donor** ("agreed"): Update lock `state=CONFIRMED` cond `claimId=:c AND state=CALL_LEASE AND leaseExpiresAt>=:now` (or already CONFIRMED by same claim) + case META `confirmed = confirmed+1` cond `confirmed + verified + 1 <= units AND status active`. CONFIRMED locks have no lease expiry.
3. **Withdraw/cancel**: delete lock cond `claimId=:c`; `confirmed-1`. Case cancel sets status CANCELLED first (blocks claims via #1 condition), then a retry-safe cleanup + reconciliation sweep releases locks via GSI1 `LOCKCASE#`.
4. **Verify donation**: Put `IDEMP#verify:<claimId>` (attribute_not_exists) + Put `DONOR#d/DON#case:<claimId>` + case META `confirmed-1, verified+1` cond `confirmed >= 1` + Delete lock cond `claimId` + Update donor lastDonation (cond newer) + Put audit. Fulfilled when verified = units.
5. **Accept case**: Put `RESP#u` cond not exists/DECLINED + case META `acceptedCount+1`, `status = ACTIVE` cond `status IN (AWAITING_RESPONSE,ACTIVE)`.
6. **Escalate**: Put `IDEMP#esc:<caseId>` (attribute_not_exists) + case META `escalated=true, escalatedAt` cond `status = AWAITING_RESPONSE AND acceptedCount = 0 AND escalated = false` (+ immediate triggers) + Put notification(s) + outbox. A lost race with acceptance simply fails the condition → no escalation.
7. **Last admin**: role change/deactivate of an ADMIN: Update `ORG/ADMINCOUNT` cond `activeAdmins >= 2` + Update user cond `version=:v`.
8. **Reserve inventory**: Update `INV#.../STOCK` `available -= q, reserved += q` cond `available >= :q` + Put TASK + Put movement + Update requirement `reservedQty` cond `approvedQty - reservedQty - distributedQty >= :q`.
9. **Distribute/return/cancel**: mirror of #8 with `reserved >= :q`.
10. **CSV import**: per row `sourceKey = camp:<campId>:<rowHash>`; donor resolution by `IDENT#hmac`; ambiguous ⇒ review queue; donation put cond not exists. Re-import = all no-ops.

## Pagination / batching
All lists use `LastEvaluatedKey` encoded as opaque cursor (HMAC-signed). Batch writes loop on `UnprocessedItems` with backoff. No Scans except admin-only seed/reconcile where the sweep is a GSI query (`ESC#0` partition by deadline).

## Retention
Audit and donation history permanent. Notifications 90d TTL, idempotency 30d TTL, outbox 30d TTL (TTL is cleanup only, never correctness).
