INSERT INTO workspaces (id, name) VALUES ('evaluation', 'Evaluation workspace');

CREATE TABLE contracts (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36),
  workspaceId TEXT NOT NULL REFERENCES workspaces(id),
  vendorName TEXT NOT NULL CHECK (length(trim(vendorName)) BETWEEN 1 AND 160),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  description TEXT CHECK (length(description) <= 4000),
  amountMinor INTEGER CHECK (amountMinor BETWEEN 0 AND 100000000000),
  currency TEXT CHECK (currency IN ('USD','EUR','GBP','INR','SGD','AUD','CAD','JPY','KWD')),
  billingCycle TEXT CHECK (billingCycle IN ('monthly','quarterly','annual')),
  nextRenewalDate TEXT CHECK (nextRenewalDate IS NULL OR
    (length(nextRenewalDate) = 10 AND nextRenewalDate >= '1000-01-01'
     AND date(nextRenewalDate, '+0 days') IS nextRenewalDate)),
  noticeDays INTEGER CHECK (noticeDays BETWEEN 0 AND 3650),
  explicitCancellationDate TEXT CHECK (explicitCancellationDate IS NULL OR
    (length(explicitCancellationDate) = 10 AND explicitCancellationDate >= '1000-01-01'
     AND date(explicitCancellationDate, '+0 days') IS explicitCancellationDate)),
  autoRenew INTEGER CHECK (autoRenew IN (0,1)),
  owner TEXT CHECK (length(owner) BETWEEN 1 AND 160),
  category TEXT CHECK (length(category) BETWEEN 1 AND 80),
  notes TEXT CHECK (length(notes) <= 4000),
  source TEXT NOT NULL CHECK (source IN ('manual','mcp')),
  reviewStatus TEXT NOT NULL DEFAULT 'pending' CHECK (reviewStatus IN ('pending','reviewed','archived')),
  idempotencyKey TEXT NOT NULL CHECK (length(idempotencyKey) BETWEEN 1 AND 128),
  fingerprint TEXT NOT NULL CHECK (length(fingerprint) = 64),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  mutationId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  annualizedMinor INTEGER GENERATED ALWAYS AS (
    CASE WHEN currency IS NOT NULL THEN amountMinor *
      CASE billingCycle WHEN 'monthly' THEN 12 WHEN 'quarterly' THEN 4 WHEN 'annual' THEN 1 END END
  ) STORED,
  cancellationDeadline TEXT GENERATED ALWAYS AS (
    coalesce(explicitCancellationDate, date(nextRenewalDate, '-' || noticeDays || ' days'))
  ) STORED,
  UNIQUE (workspaceId, id),
  UNIQUE (workspaceId, idempotencyKey)
) STRICT;

CREATE INDEX contracts_review ON contracts(workspaceId, reviewStatus, updatedAt, id);
CREATE INDEX contracts_renewal ON contracts(workspaceId, nextRenewalDate, id) WHERE reviewStatus <> 'archived';
CREATE INDEX contracts_notice ON contracts(workspaceId, cancellationDeadline, id) WHERE reviewStatus <> 'archived';

CREATE TABLE contract_events (
  id TEXT PRIMARY KEY NOT NULL,
  workspaceId TEXT NOT NULL,
  contractId TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('created','edited','reviewed','archived')),
  actor TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('manual','mcp')),
  version INTEGER NOT NULL CHECK (version >= 1),
  changes TEXT NOT NULL CHECK (json_valid(changes)),
  createdAt TEXT NOT NULL,
  FOREIGN KEY (workspaceId, contractId) REFERENCES contracts(workspaceId, id),
  UNIQUE (workspaceId, contractId, version)
) STRICT;

CREATE TABLE evaluation_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  workspaceId TEXT NOT NULL REFERENCES workspaces(id),
  csrfToken TEXT NOT NULL,
  expiresAt INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_expiry ON evaluation_sessions(expiresAt);
