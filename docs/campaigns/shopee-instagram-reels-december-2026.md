# Shopee Instagram Reels December Mission — Affiliate BU Pilot

**Status:** IN PROGRESS — campaign intake blocked on verified mission terms  
**Target period:** December 2026 (exact start/end timestamps not yet verified)  
**Repository:** `vutting895/Voom-studio-affiliate-`  
**Baseline:** `main` at `0b9476b36b70cce3448090c5ae89317514ec4023`  
**Campaign entry URL:** https://s.shopee.co.th/5AuWnRKEzQ

## 1. Objective

Use the Shopee Thailand **Instagram Reels December Mission** as a real-world acceptance scenario for the Affiliate BU. Validate campaign intake, eligibility, content workflow, submission evidence, attribution, commission/bonus reconciliation, and auditability without fabricating provider data or claiming a mission is completed before Shopee confirms it.

This pilot is separate from NOVA and must use Affiliate-owned code, credentials, data boundaries, and approvals.

## 2. Verified facts vs. unresolved inputs

### Verified from repository state
- Main is currently at `0b9476b36b70cce3448090c5ae89317514ec4023`.
- Open PR #80 is a draft fail-closed marketplace-integrity correction. Its latest head does not yet have exact-head CI evidence.
- Open PR #79 records an owner-reported API approval; it does not prove provider authentication, account identity, entitlement, or a successful API response.
- Existing policy keeps marketplace OAuth/data retrieval and social publishing disabled until independently verified.

### Must be captured from the logged-in Shopee campaign page
Do not infer or hard-code any of the following:
- Exact campaign name and campaign/mission identifier.
- Start/end date, timezone, submission deadline, and any daily/weekly windows.
- Creator/account eligibility, follower thresholds, country/account restrictions.
- Required Reels count, duration, format, hashtags, mentions, product/category constraints.
- Public/private visibility rules, minimum live duration, deletion/edit restrictions.
- Submission method, proof requirements, review/acceptance states.
- Bonus tiers, quotas, caps, payout schedule, exclusions, reversal/refund rules.
- Whether Shopee Affiliate links, product tags, campaign links, or specific tracking parameters are required.

**Current blocker:** The supplied short link could not be independently resolved in the available browser/search context. Campaign terms and eligibility remain UNVERIFIED until screenshots or text from the authenticated mission page are supplied and reviewed.

## 3. Pilot workflow and state model

Use explicit states; never collapse these into a generic “completed” state:

1. `INTAKE_PENDING` — mission captured, terms not yet verified.
2. `TERMS_VERIFIED` — all eligibility, deliverable, deadline, and reward rules have evidence.
3. `ELIGIBILITY_PENDING` / `ELIGIBLE` / `INELIGIBLE` — creator eligibility decision with evidence.
4. `CONTENT_BRIEFED` — approved content plan/script exists.
5. `CONTENT_DRAFTED` — draft asset/script exists; not published.
6. `CONTENT_QA_PASSED` / `CONTENT_QA_FAILED` — checklist result and reviewer recorded.
7. `PUBLISHED_UNVERIFIED` — creator reports publication; platform evidence pending.
8. `PUBLISHED_VERIFIED` — public URL and timestamp checked by a human.
9. `SUBMITTED` — mission submission evidence captured.
10. `ACCEPTED` / `REJECTED` / `REVISION_REQUIRED` — Shopee decision evidence captured.
11. `ATTRIBUTION_PENDING` — clicks/orders not yet provider-confirmed.
12. `ATTRIBUTION_VERIFIED` — source report and reporting window attached.
13. `REWARD_PENDING` — eligible performance/reward not yet payable.
14. `REWARD_CONFIRMED` / `REWARD_REVERSED` / `CLOSED` — reconcile only from authoritative evidence.

Every transition must record actor, timestamp, prior state, next state, evidence reference, and reason. Repeated submissions and webhook/import retries must be idempotent.

## 4. Minimum campaign record

- `campaign_id`: internal immutable ID.
- `provider`: `shopee_th`.
- `provider_campaign_id`: nullable until captured from Shopee.
- `campaign_name`, `source_url`, `terms_version`, `terms_captured_at`.
- `starts_at`, `ends_at`, `submission_deadline`, `timezone`: nullable until verified.
- `eligibility_rules`, `deliverable_rules`, `reward_rules`: structured, source-backed values; unknown values remain null.
- `creator_owner_id`: authenticated Affiliate owner identity only.
- `status`, `evidence_refs`, `created_at`, `updated_at`.

Related records should separately represent content assets, published post evidence, mission submissions, provider decisions, tracked links, provider attribution reports, commission ledger entries, and audit events. Do not place access tokens or secrets in campaign/evidence records.

## 5. Test plan

| ID | Test | Pass condition |
|---|---|---|
| M01 | Campaign intake | URL and source evidence saved; unresolved terms remain null |
| M02 | Terms verification | Each required rule has source evidence and reviewer |
| M03 | Eligibility | Eligible/ineligible result is explainable and auditable |
| M04 | Deliverable validation | Reels count, format, tags, deadlines validated against verified terms |
| M05 | Content QA | Disclosure, product-claim accuracy, CTA, and format checks recorded |
| M06 | Publication evidence | Public URL and timestamp verified; user assertion alone is insufficient |
| M07 | Submission | Submission receipt/reference stored; retry is idempotent |
| M08 | Acceptance | Accepted/rejected state requires Shopee evidence |
| M09 | Click attribution | Only observed, deduplicated tracked-link clicks are counted |
| M10 | Orders/commission | Provider-confirmed values only; pending and reversed values separated |
| M11 | Bonus calculation | Formula uses verified terms; boundary/cap/duplicate tests pass |
| M12 | Audit/export | Full evidence chain can be exported and reconciled |

## 6. Safety, cost, and release gates

- Feature branch only; no direct Main changes, merge, production deployment, or production database mutation.
- Zero-cost target; no paid API, ad spend, paid media generation, or billing-plan change.
- No marketplace connection is assumed. Keep Shopee/Lazada OAuth and Auto Pull disabled until provider authentication, account identity, entitlement, and a read-only response are verified.
- No Instagram OAuth or auto-publishing. Creator manually publishes and submits; VOOM records evidence only.
- Do not fabricate products, commissions, clicks, orders, acceptance, bonuses, or payout status.
- Keep all secrets out of Git, logs, fixtures, reports, and screenshots.
- Any schema/runtime change requires separate review, tests, and explicit approval before deployment.

## 7. Immediate execution sequence

1. Obtain and verify the authenticated Shopee mission details.
2. Freeze the campaign terms into a versioned evidence record.
3. Map the workflow to existing Affiliate campaign/submission/analytics APIs; identify gaps before coding.
4. Implement the smallest isolated feature-branch slice with tests and no provider side effects.
5. Run exact-head typecheck, unit/safety tests, frontend build, and applicable integration tests.
6. Produce a truthful pilot report: verified, unverified, blocked, and failed items separated.
7. Request review; do not merge or deploy automatically.

## 8. Current acceptance decision

**NOT READY FOR LIVE CAMPAIGN EXECUTION.** The repository can begin a controlled, evidence-first pilot, but live mission eligibility, exact terms, submission, acceptance, and rewards are not yet verified. The next required input is the mission details from the logged-in Shopee page.
