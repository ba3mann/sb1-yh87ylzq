/*
  # Add Current Balance and Credit Card Account fields to categories table

  1. New Columns
    - `current_balance` (numeric, default 0) - stores current balance amount for categories
    - `credit_card_acct` (text, default 'No') - indicates if category is a credit card account
  
  2. Constraints
    - Add check constraint to ensure credit_card_acct only accepts 'Yes' or 'No' values
  
  3. Security
    - No RLS changes needed as existing policies will cover new columns
*/

-- Add current_balance column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'categories' AND column_name = 'current_balance'
  ) THEN
    ALTER TABLE categories ADD COLUMN current_balance numeric DEFAULT 0;
  END IF;
END $$;

-- Add credit_card_acct column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'categories' AND column_name = 'credit_card_acct'
  ) THEN
    ALTER TABLE categories ADD COLUMN credit_card_acct text DEFAULT 'No';
  END IF;
END $$;

-- Add check constraint for credit_card_acct
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.check_constraints
    WHERE constraint_name = 'categories_credit_card_acct_check'
  ) THEN
    ALTER TABLE categories ADD CONSTRAINT categories_credit_card_acct_check 
    CHECK (credit_card_acct = ANY (ARRAY['Yes'::text, 'No'::text]));
  END IF;
END $$;