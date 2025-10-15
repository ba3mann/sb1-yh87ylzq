/*
  # Fix monthly balances policy conflict

  1. Changes
    - Safely drop existing policies before creating new ones
    - Add proper error handling for policy creation
    - Ensure table exists with correct structure
    - Maintain RLS security
*/

DO $$ 
BEGIN
  -- Drop all existing policies first
  DROP POLICY IF EXISTS "Users can manage their own monthly balances" ON monthly_balances;
  DROP POLICY IF EXISTS "Users can insert their own monthly balances" ON monthly_balances;
  DROP POLICY IF EXISTS "Users can update their own monthly balances" ON monthly_balances;
  DROP POLICY IF EXISTS "Users can delete their own monthly balances" ON monthly_balances;
  DROP POLICY IF EXISTS "Users can view their own monthly balances" ON monthly_balances;

  -- Create table if it doesn't exist
  CREATE TABLE IF NOT EXISTS monthly_balances (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id),
    month integer NOT NULL CHECK (month >= 0 AND month <= 11),
    year integer NOT NULL,
    beginning_balance numeric NOT NULL DEFAULT 0,
    created_at timestamptz DEFAULT now(),
    UNIQUE(user_id, month, year)
  );

  -- Enable RLS
  ALTER TABLE monthly_balances ENABLE ROW LEVEL SECURITY;

  -- Create new policy
  CREATE POLICY "Users can manage their own monthly balances"
    ON monthly_balances
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

EXCEPTION
  WHEN others THEN
    -- Log error details
    RAISE NOTICE 'Error creating policy: %', SQLERRM;
    -- Re-raise the error
    RAISE;
END $$;