/*
  # Fix escrow balance persistence

  1. Changes
    - Create monthly_escrow_balances table with proper structure
    - Enable RLS and add security policies
    - Ensure proper constraints and defaults

  2. Security
    - Enable RLS
    - Add policy for authenticated users to manage their own balances
*/

DO $$ 
BEGIN
  -- Create table if it doesn't exist
  CREATE TABLE IF NOT EXISTS monthly_escrow_balances (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id),
    month text NOT NULL,
    year integer NOT NULL,
    balance numeric NOT NULL DEFAULT 0,
    created_at timestamptz DEFAULT now(),
    UNIQUE(user_id, month, year)
  );

  -- Enable RLS
  ALTER TABLE monthly_escrow_balances ENABLE ROW LEVEL SECURITY;

  -- Drop existing policies if they exist
  DROP POLICY IF EXISTS "Users can manage their own escrow balances" ON monthly_escrow_balances;
  DROP POLICY IF EXISTS "Users can delete their own escrow balances" ON monthly_escrow_balances;
  DROP POLICY IF EXISTS "Users can insert their own escrow balances" ON monthly_escrow_balances;
  DROP POLICY IF EXISTS "Users can update their own escrow balances" ON monthly_escrow_balances;
  DROP POLICY IF EXISTS "Users can view their own escrow balances" ON monthly_escrow_balances;

  -- Create policies
  CREATE POLICY "Users can manage their own escrow balances"
    ON monthly_escrow_balances
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

END $$;