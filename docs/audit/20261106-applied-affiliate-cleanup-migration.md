# Archived applied migration evidence: affiliate cleanup (2026-11-01)

> **ARCHIVE ONLY — DO NOT EXECUTE OR REPLAY.**
>
> This document preserves the SQL statement recorded by the existing Supabase project's migration ledger. It is not a new migration and is intentionally stored outside `supabase/migrations/`. Do not copy this statement into a deployable migration, run it manually, or replay it in another environment.

## Source and verification

- Source project: existing Supabase target `rovhmjeowracayicbqij`
- Applied migration version: `20261101123853`
- Applied migration name: `affiliate_cleanup_legacy_tables`
- Read from: `supabase_migrations.schema_migrations.statements`
- Read-only recovery date: 2026-11-06
- Recorded rollback value: `NULL` (no rollback statements recorded)

The SQL below is the statement recovered from the applied migration ledger. It is not reconstructed from table names or guessed.

## Recovered SQL (historical only)

```sql

drop table if exists
  public.user_brokers,
  public.ai_strategy_state,
  public.video_histories,
  public.bot_config,
  public.latest_signal,
  public.nova_approval_requests,
  public.nova_agent_threads,
  public.broker_connections;

```

## Impact and isolation warning

The applied cleanup statement explicitly drops:

- legacy tables: `user_brokers`, `ai_strategy_state`, `video_histories`, `bot_config`, `latest_signal`
- NOVA approval tables: `nova_approval_requests`, `nova_agent_threads`
- MT5 broker connection table: `broker_connections`

The same project's migration ledger shows earlier applied migrations named `nova_durable_approval_lifecycle` and `mt5_customer_connections`, which created the NOVA approval tables and the MT5 broker connection table respectively. The cleanup migration therefore crossed the intended Affiliate/NOVA/MT5 database boundary.

**Data impact is not established:** the historical SQL proves that the tables were dropped; it does not establish whether they contained rows immediately before the drop or whether any data was recoverable elsewhere. No historical row contents were read for this recovery.

The current project also has an Active Edge Function named `nova-staging-auth-isolation-once`. Do not modify or delete that function as part of Affiliate work. This project is shared and must not be described as physically Affiliate-only.

## Follow-up rules

1. Preserve this document as an audit artifact only.
2. Do not replay this migration in staging, production, a new project, or a reset branch.
3. Do not restore or recreate any NOVA/MT5 table from this Affiliate workstream. Any recovery belongs to the owning project and requires its own review and explicit approval.
4. Before further Affiliate DDL, reconcile the shared project's ownership boundaries and ensure future changes are additive and strictly Affiliate-scoped.
5. No database change was made while recovering this statement.
