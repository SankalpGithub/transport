BEGIN;

ALTER TABLE transactions
  DROP COLUMN total;

ALTER TABLE transactions
  ADD COLUMN total NUMERIC(14, 2) GENERATED ALWAYS AS (
    aay_wheat + aay_rice + phh_wheat + phh_rice + sugar
  ) STORED;

COMMIT;
