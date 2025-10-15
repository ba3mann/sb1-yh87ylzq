/*
  # Update RLS policies for monthly escrow balances

  1. Changes
    - Remove existing ALL policy
    - Add specific policies for INSERT, UPDATE, DELETE, and SELECT operations
    - Ensure public access with proper user_id checks

  2. Security
    - Maintains RLS protection
    - Allows users to manage only their own escrow balances
    - Provides granular control over different operations
*/

-- Drop existing policy
DROP POLICY IF EXISTS "Users can manage their own escrow balances" ON monthly_escrow_balances;

-- Add specific policies for each operation
CREATE POLICY "Users can insert their own escrow balances"
ON monthly_escrow_balances
FOR INSERT
TO public
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own escrow balances"
ON monthly_escrow_balances
FOR UPDATE
TO public
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own escrow balances"
ON monthly_escrow_balances
FOR DELETE
TO public
USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own escrow balances"
ON monthly_escrow_balances
FOR SELECT
TO public
USING (auth.uid() = user_id);