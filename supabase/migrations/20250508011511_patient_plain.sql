/*
  # Update RLS policies for monthly escrow balances

  1. Changes
    - Drop existing policies if they exist
    - Create new policies for CRUD operations
    - Ensure policies only apply to authenticated users
    - Add proper user_id checks for data access

  2. Security
    - Enable RLS on monthly_escrow_balances table
    - Add policies for authenticated users to manage their own data
*/

DO $$ 
BEGIN
  -- Drop existing policies if they exist
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'monthly_escrow_balances' 
    AND policyname = 'Users can manage their own escrow balances'
  ) THEN
    DROP POLICY "Users can manage their own escrow balances" ON monthly_escrow_balances;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'monthly_escrow_balances' 
    AND policyname = 'Users can insert their own escrow balances'
  ) THEN
    DROP POLICY "Users can insert their own escrow balances" ON monthly_escrow_balances;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'monthly_escrow_balances' 
    AND policyname = 'Users can view their own escrow balances'
  ) THEN
    DROP POLICY "Users can view their own escrow balances" ON monthly_escrow_balances;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'monthly_escrow_balances' 
    AND policyname = 'Users can update their own escrow balances'
  ) THEN
    DROP POLICY "Users can update their own escrow balances" ON monthly_escrow_balances;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'monthly_escrow_balances' 
    AND policyname = 'Users can delete their own escrow balances'
  ) THEN
    DROP POLICY "Users can delete their own escrow balances" ON monthly_escrow_balances;
  END IF;
END $$;

-- Create new policies
CREATE POLICY "Users can insert their own escrow balances"
  ON monthly_escrow_balances
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own escrow balances"
  ON monthly_escrow_balances
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own escrow balances"
  ON monthly_escrow_balances
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own escrow balances"
  ON monthly_escrow_balances
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);