-- EcoMap 11b: ledger entry type for My World level rewards (own migration: a new enum value cannot
-- be used in the same transaction).
alter type public.points_transaction_type add value if not exists 'world_level_reward';
