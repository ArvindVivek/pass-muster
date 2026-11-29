// The five Pass Muster tables (design.md section 4). src/index.ts passes APP_MIGRATIONS to the kit's
// registerMigrations once; the kit's install trigger and reaper run them after the kit's own DDL
// (contract C11). Each statement is one migration: Forge SQL's migrationRunner runs one statement
// per name. Names are stable forever; a schema change is a new name (co_v2_...), never an edit.
import type { Migration } from '../kit';

export const APP_MIGRATIONS: Migration[] = [
  {
    name: 'co_v1_req_status',
    ddl: `CREATE TABLE IF NOT EXISTS co_req_status (
  req_id VARCHAR(20) PRIMARY KEY,
  status VARCHAR(32) NOT NULL DEFAULT 'not_assessed',
  partial VARCHAR(32) NOT NULL DEFAULT 'none',
  ready_to_confirm TINYINT NOT NULL DEFAULT 0,
  confirmed_by VARCHAR(128) NULL,
  confirmed_at DATETIME NULL,
  note VARCHAR(1000) NULL,
  seed_tag VARCHAR(40) NULL,
  updated_at DATETIME NOT NULL
)`,
  },
  {
    name: 'co_v1_plan_item',
    ddl: `CREATE TABLE IF NOT EXISTS co_plan_item (
  id VARCHAR(36) PRIMARY KEY,
  req_id VARCHAR(20) NOT NULL,
  jira_key VARCHAR(32) NULL,
  weakness VARCHAR(500) NOT NULL,
  milestone VARCHAR(500) NULL,
  owner_account_id VARCHAR(128) NULL,
  due_date DATE NULL,
  state VARCHAR(8) NOT NULL DEFAULT 'open',
  seed_tag VARCHAR(40) NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_plan_req (req_id),
  INDEX idx_plan_jira (jira_key)
)`,
  },
  {
    name: 'co_v1_evidence_link',
    ddl: `CREATE TABLE IF NOT EXISTS co_evidence_link (
  id VARCHAR(36) PRIMARY KEY,
  req_id VARCHAR(20) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  ref VARCHAR(500) NOT NULL,
  title VARCHAR(300) NOT NULL,
  state VARCHAR(12) NOT NULL DEFAULT 'confirmed',
  added_by VARCHAR(128) NOT NULL,
  added_at DATETIME NOT NULL,
  seed_tag VARCHAR(40) NULL,
  INDEX idx_ev_req (req_id)
)`,
  },
  {
    name: 'co_v1_evidence_check',
    ddl: `CREATE TABLE IF NOT EXISTS co_evidence_check (
  id VARCHAR(36) PRIMARY KEY,
  req_id VARCHAR(20) NOT NULL,
  evidence_id VARCHAR(36) NOT NULL,
  verdict VARCHAR(12) NULL,
  quote VARCHAR(1000) NULL,
  reason VARCHAR(300) NULL,
  flag_draft TINYINT NOT NULL DEFAULT 0,
  failed TINYINT NOT NULL DEFAULT 0,
  checked_at DATETIME NOT NULL,
  input_hash CHAR(64) NOT NULL,
  UNIQUE KEY uq_check (evidence_id, req_id)
)`,
  },
  {
    name: 'co_v1_assessment',
    ddl: `CREATE TABLE IF NOT EXISTS co_assessment (
  id VARCHAR(36) PRIMARY KEY,
  score INT NOT NULL,
  allowed TINYINT NOT NULL,
  reasons_json TEXT NOT NULL,
  weak_points INT NOT NULL,
  weak_items_json TEXT NOT NULL,
  conditional_date DATE NULL,
  rules_checked_on DATE NOT NULL,
  saved_by VARCHAR(128) NOT NULL,
  saved_at DATETIME NOT NULL
)`,
  },
];
