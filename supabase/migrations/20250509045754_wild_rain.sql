/*
  # Add monthly balances table

  1. New Tables
    - `monthly_balances`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `month` (integer, 0-11)
      - `year` (integer)
      - `beginning_balance` (numeric)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `monthly_balances` table
    - Add policy for authenticated users to manage their own balances
*/

DO $$ 
BEGIN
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

  -- Enable RLS if not already enabled
  ALTER TABLE monthly_balances ENABLE ROW LEVEL SECURITY;

  -- Drop existing policy if it exists
  DROP POLICY IF EXISTS "Users can manage their own monthly balances" ON monthly_balances;

  -- Create new policy
  CREATE POLICY "Users can manage their own monthly balances"
    ON monthly_balances
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;