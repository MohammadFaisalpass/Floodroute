# Supabase migration ledger reconciliation

Checked against the live Supabase project on 2026-12-11.

## Live ledger

| Version | Recorded migration name | Matching source file |
|---|---|---|
| 20261211143128 | phase6_7_foundation_verified_places_sos_simulation | No exact versioned file. Related source: `20261211000000_phase6_verified_places_admin_sos_simulation.sql`; exact SQL equivalence has not been established. |
| 20261211143300 | phase6_public_data_and_rpc_hardening | No matching source migration file found in the repository. |
| 20261211143636 | secure_public_report_views_and_search_paths | Related source: `20261211150000_secure_public_report_views.sql`; version differs and exact applied SQL equivalence has not been established. |
| 20261211143938 | atomic_admin_place_and_simulation_audits | Related source: `20261211160000_atomic_admin_curation_simulation.sql`; version differs and exact applied SQL equivalence has not been established. |
| 20261211151016 | index_uncovered_foreign_keys | Exact source: `20261211151016_index_uncovered_foreign_keys.sql`. |

## Schema verification

- All 14 exposed `public` tables have RLS enabled.
- Live schema contains Phase 1 areas/roles, Phase 3 report lifecycle fields and functions, Phase 4/5 verification/trust/weather tables, and Phase 6/7 verified-place, moderation, SOS, simulation and audit tables.
- The four pre-existing ledger entries do not cover the historical Phase 1 catch-up, Phase 3, Phase 4 and Phase 5 migration files.
- Seven uncovered foreign-key indexes were added in the new migration `20261211151016`; Supabase now reports no unindexed-foreign-key warning.
- Supabase still reports 29 unused indexes (INFO). This is expected on a small/low-traffic pilot database; do not drop them without workload evidence.

## Why the historical ledger is not auto-repaired here

The Supabase MCP migration interface exposes the ledger's version/name but not the exact SQL text originally executed for the four existing entries. Several repo migration filenames have different timestamps from the live ledger, and one recorded migration has no corresponding source file. The Phase 1/3/4/5 schema objects exist live, but that alone does not prove that a particular historical migration's complete SQL was applied.

Therefore no old migration was replayed and no historical version was inserted into the ledger by hand. Doing either without a reviewed schema-and-function comparison could duplicate DDL, overwrite production policies/functions, or falsely mark unapplied changes as applied.

## Safe next steps for a full reconciliation

1. Take and verify a Supabase backup/PITR restore point.
2. Retrieve the exact SQL for each of the four recorded migration entries from the original deployment records, if available.
3. Compare every Phase 1/3/4/5 migration statement with live tables, columns, constraints, indexes, triggers, policies, grants, views and function definitions.
4. For each historical migration, mark it applied with Supabase CLI `migration repair --status applied` only after proving the complete migration's effects are already present. Do not use `apply` to replay it.
5. Keep any genuinely missing DDL in a new forward-only migration with a matching timestamped source file.
6. Run Supabase security/performance advisors and the project's SQL security assertions after reconciliation.

Until those steps are completed, the database schema is operational but its migration history is not fully reproducible from the repository alone.
