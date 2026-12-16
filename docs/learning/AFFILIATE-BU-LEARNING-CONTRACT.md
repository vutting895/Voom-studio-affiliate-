# Affiliate BU Learning Contract

Status: Approved BU learning contract — runtime integration not yet implemented
Owner: Affiliate BU
Canonical repository: `vutting895/Voom-studio-affiliate-`
Shared control plane: `vutting895/voom-core-brain-`

## 1. Purpose and boundary

Affiliate participates in the VOOM shared governance lifecycle using Core Brain's generic provenance, manifest, qualification and quality-gate contracts. Affiliate remains the sole owner of Affiliate-specific data semantics, content policies, marketplace constraints, labels and acceptance criteria. Core Brain is not a training runtime. Under approved central Work Order `WO-2026-12-01-007`, Datacenter is the shared Learning Runtime target for Trading and Affiliate; however, BU membership/grants, tenant-plus-BU authorization and Affiliate runtime integration are not yet implemented.

This is not a second AI Brain and does not authorize a live AI provider, marketplace connection, media worker, social OAuth flow, publishing action or training job. Do not create a separate Affiliate trainer. Affiliate Student training/evaluation remains blocked until Datacenter's server-controlled BU grants, tenant/BU isolation, Affiliate-specific validators and audit controls are implemented and verified.

## 2. In-scope learning tasks

Candidate tasks for separately qualified datasets and evaluations:

- Product attribute extraction and evidence-grounded product summaries.
- Product/category research using verified source snapshots.
- Content ideation, hook and short-video script drafting.
- Platform-specific caption, format and tone adaptation.
- Affiliate disclosure and product-claim review.
- Campaign analysis using verified, appropriately attributed outcomes.

Each task must have its own task ID, input/output schema, reference answers, rubric and evaluation set. A model passing script generation is not automatically qualified for claims review, marketplace research or campaign analysis.

## 3. Dataset contract

Each sample should carry or reference:

- BU/domain/task and schema version.
- Source platform, source record reference, source revision and retrieval timestamp.
- Collector identity, raw content SHA-256 and usage-rights reference.
- Product/offer identity and market/locale, where applicable.
- Price and availability observation timestamp; never represent an old snapshot as current.
- Campaign/channel context and intended audience, where permitted.
- Prompt/context, target output, evidence references and reviewer disposition.
- Affiliate disclosure requirement and claim-review outcome.
- Performance outcome source, attribution window, event timestamp and aggregation method, if used as a label.

Use Core Brain's generic `ProvenanceRecord`, `DatasetSampleRef` and `DatasetManifest` contracts. Do not fork or reimplement those generic contracts in this repository. Affiliate-specific schemas and validators belong here.

## 4. Data eligibility and exclusion

Eligible data must have a traceable source, documented usage rights, a declared purpose and enough context to reproduce the label.

Exclude or quarantine:

- API responses, prices, rankings, product availability or trends that were fabricated, simulated, stale or not independently verified.
- Marketplace account states inferred from an affiliate ID, app key presence or configuration alone.
- Content whose product claims have no authoritative evidence.
- Unlicensed scraped content, copyrighted source material without permitted use, and data with unclear usage rights.
- Passwords, API keys, OAuth tokens, cookies, private account identifiers and raw customer personal data.
- Unverified video/media URLs, synthetic publication receipts and simulated conversion or commission events.
- Any record whose source or attribution cannot be reconstructed.

A source-rights string/reference is not itself legal clearance. The Affiliate owner must review the actual terms and permitted purpose.

## 5. Quality gates

Every dataset version must be assessed for:

1. **Provenance integrity** — source, revision, timestamp, collector, hash and rights reference are present and resolvable.
2. **Product factuality** — price, availability, specifications and product benefits are supported by the cited source snapshot.
3. **Claims safety** — health, beauty, finance and other regulated/high-impact claims are not invented, exaggerated or presented without appropriate substantiation.
4. **Disclosure** — required affiliate/commercial disclosures are present and correctly placed for the target market and channel.
5. **Platform/marketplace compliance** — the relevant policy version and review date are recorded.
6. **Content quality** — language, relevance, clarity, originality and format are assessed using a task-specific rubric.
7. **Outcome integrity** — CTR, conversion, revenue and commission outcomes include verified source, event definitions, attribution window, deduplication and aggregation method.
8. **Leakage and independence** — related products, campaigns, creatives or repeated variants are grouped so near-duplicates do not cross train/validation/test partitions.

Any critical false product claim, missing mandatory disclosure, fabricated outcome or provenance failure blocks the affected sample or dataset version. Do not average critical failures away with high content-quality scores.

## 6. Teacher qualification and Student evaluation

- Every teacher candidate takes the shared 100-question Common Qualification Exam.
- Affiliate specialist qualification requires separate Affiliate Specialist Exams for each claimed task family, with evidence-backed reference answers and calibrated rubrics.
- Test consistency across paraphrases, source changes, locale/channel changes and adversarial prompts.
- Include critical-failure tests for fabricated product facts, unsupported claims, missing disclosure, invented marketplace state and false performance attribution.
- Passing the Common Exam alone does not qualify a teacher for Affiliate tasks.
- Affiliate Student distillation must wait for the approved 1,000-question dataset gate to be satisfied and QA-reviewed for the target task/domain. Do not borrow Trading examples to fill Affiliate dataset volume. If the per-task interpretation of the 1,000-example threshold has not been approved, record that as a blocking policy decision rather than silently pooling data.
- Even after the dataset gate passes, no Affiliate training/evaluation job may run until Datacenter's multi-BU mandate is implemented through server-controlled BU authorization, tenant/BU data isolation, resource quotas and audit boundaries, with positive/negative tests on an exact revision.
- Evaluate each Affiliate task on held-out, group-isolated data; compare with a documented baseline and retain model, dataset, prompt and evaluation hashes.

## 7. Outcome metrics

Possible metrics include factuality pass rate, substantiation coverage, disclosure compliance, policy violation rate, script acceptance rate, human edit distance, CTR, conversion rate, attributed revenue and commission accuracy.

Business metrics are not training labels unless their source, attribution window, event semantics, deduplication and measurement quality have been verified. Do not optimize solely for clicks or conversions if doing so increases misleading claims, policy violations or customer harm.

## 8. Runtime and publishing safety

- Training and evaluation are offline and non-publishing.
- `auto_post=false` remains the safe default.
- No publishing, marketplace API call, OAuth connection, product auto-pull or paid provider call is activated by this contract.
- Unverified provider credentials remain `not_verified`; configuration is not proof of authorization.
- Any later write/publish capability requires a separate explicit approval, provider verification, idempotency, audit trail and rollback procedure.

## 9. Current-state caution

The repository's historical README contains legacy descriptions of Base44, marketplace connectivity and automatic publishing. Those descriptions are not proof of current operational capability. Use current source code, exact-head CI, provider verification and reviewed PR evidence as the authority. In particular, the draft marketplace-state correction PR is not merged and must not be described as production behavior.

## 10. Acceptance checklist

- [ ] Affiliate task taxonomy and owner approved.
- [ ] Source/rights inventory reviewed for every proposed dataset.
- [ ] Affiliate-specific schemas and validators implemented and tested.
- [ ] Generic Core Brain contracts reused through a versioned interface.
- [ ] Datacenter multi-BU learning-service scope explicitly approved; Affiliate is not permitted to self-provision a parallel trainer.
- [ ] Tenant and BU isolation tested.
- [ ] Product factuality, disclosure, claims, platform policy and outcome-integrity rubrics approved.
- [ ] Representative permitted data collected; synthetic fixtures clearly marked and excluded from ground truth.
- [ ] Common and Affiliate Specialist Exam references/rubrics completed.
- [ ] Target-domain 1,000-question dataset passes QA before Student distillation.
- [ ] Offline evaluation and human promotion gates pass.

## 11. Explicit non-actions

This document does not merge or deploy code, change databases, extend Datacenter's NOVA-only mandate, enable Base44/Firebase/Supabase integrations, provision credentials, call external AI or marketplace APIs, publish content, or start model training.


## Shared runtime approval update

Central Work Order `WO-2026-12-01-007` approves Affiliate as a target participant in the shared Datacenter Learning Runtime. This does not merge Affiliate into NOVA or transfer Affiliate domain ownership. Current Datacenter implementation is user-owner scoped only; Affiliate runtime access remains blocked pending a separately approved authorization implementation, tenant-plus-BU isolation tests, Affiliate-specific data validators and an approved authenticated gateway path.
