BEGIN;

ALTER TABLE transactions
  ALTER COLUMN aay_wheat TYPE NUMERIC(12, 2) USING aay_wheat::NUMERIC(12, 2),
  ALTER COLUMN aay_rice TYPE NUMERIC(12, 2) USING aay_rice::NUMERIC(12, 2),
  ALTER COLUMN phh_wheat TYPE NUMERIC(12, 2) USING phh_wheat::NUMERIC(12, 2),
  ALTER COLUMN phh_rice TYPE NUMERIC(12, 2) USING phh_rice::NUMERIC(12, 2),
  ALTER COLUMN sugar TYPE NUMERIC(12, 2) USING sugar::NUMERIC(12, 2);

ALTER TABLE transactions
  DROP COLUMN total;

ALTER TABLE transactions
  ADD COLUMN total NUMERIC(14, 2) GENERATED ALWAYS AS (
    aay_wheat + aay_rice + phh_wheat + phh_rice
  ) STORED;

COMMIT;
