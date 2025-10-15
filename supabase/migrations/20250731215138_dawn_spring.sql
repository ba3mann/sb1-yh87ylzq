/*
  # Add Credit Limit field to categories table

  1. Changes
    - Add `credit_limit` column to categories table
    - Set default value to 0
    - Allow null values for non-credit card categories

  2. Security
    - No changes to RLS policies needed
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'categories' AND column_name = 'credit_limit'
  ) THEN
    ALTER TABLE categories ADD COLUMN credit_limit numeric DEFAULT 0;
  END IF;
END $$;