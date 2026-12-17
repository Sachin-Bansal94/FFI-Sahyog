# Implementation Plan (milestones; verify before moving on)

| # | Milestone | Exit criteria |
|---|---|---|
| M0 | Repo, docs, workspaces, lint/test tooling | builds, first commits |
| M1 | AWS foundation: CDK Data/Auth/Api stacks, budget alert, admin bootstrap, health endpoint deployed | `GET /me` works on AWS with MFA user |
| M2 | App shell + design system + admin member mgmt (users, roles, modules, deactivate, last-admin guard) | Playwright desktop+mobile screenshots; tests L, admin guard |
| M3 | Duty roster + donor registry + blood case registration + notifications (in-app + outbox) | notified duty volunteers; idempotent |
| M4 | Accept/decline, workspace, ranking, **global donor lock**, call outcomes, external donors, WhatsApp share | tests B,C,D,E,H,K |
| M5 | Fulfillment, withdrawal/replacement, cancellation cleanup, **escalation + reconcile** | tests A,F,G,I,J |
| M6 | Deploy to AWS, run concurrency tests against deployed API, commit | verified on AWS |
| M7 | CSV import + camps + blood banks + winter readiness + dashboard/analytics | test M |
| M8 | Winter Essentials MVP (communities, requirements, inventory, allocation, reservations, tasks) | tests N,O,P |
| M9 | Security review, code review, simplify, README/docs, seed, demo video script, submission | checklist complete by Dec 20 20:00 IST |

Feature freeze: Dec 20 12:00 IST. If behind: drop M8 depth first (keep Bloodline + dashboard + external donors).

Time targets: M0–M2 Dec 17; M3–M6 Dec 18; M7–M8 Dec 19; M9 Dec 20.
