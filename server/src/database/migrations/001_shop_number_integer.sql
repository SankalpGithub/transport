BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM shops
    WHERE shop_number !~ '[0-9]+$'
       OR substring(shop_number FROM '[0-9]+$')::NUMERIC
          NOT BETWEEN 1 AND 2147483647
  ) THEN
    RAISE EXCEPTION
      'Every shop_number must end in a positive integer no greater than 2147483647';
  END IF;

  IF EXISTS (
    SELECT substring(shop_number FROM '[0-9]+$')::INTEGER
    FROM shops
    GROUP BY substring(shop_number FROM '[0-9]+$')::INTEGER
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Shop numbers would not be unique after removing their prefixes';
  END IF;
END;
$$;

ALTER TABLE shops
  ALTER COLUMN shop_number TYPE INTEGER
  USING substring(shop_number FROM '[0-9]+$')::INTEGER;

ALTER TABLE shops
  ADD CONSTRAINT shops_shop_number_positive CHECK (shop_number > 0);

COMMIT;
