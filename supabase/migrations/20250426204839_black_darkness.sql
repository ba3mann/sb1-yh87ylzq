/*
  # Add year column to transactions table

  1. Changes
    - Add year column to transactions table
    - Update existing records with year from date column
    - Make year column required
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'transactions' 
    AND column_name = 'year'
  ) THEN
    ALTER TABLE transactions
    ADD COLUMN year integer;

    UPDATE transactions
    SET year = EXTRACT(YEAR FROM date);

    ALTER TABLE transactions
    ALTER COLUMN year SET NOT NULL;
  END IF;
END $$;