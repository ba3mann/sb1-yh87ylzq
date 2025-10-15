/*
  # Add Monthly Escrow Balances Table

  1. New Tables
    - `monthly_escrow_balances`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `month` (text)
      - `year` (integer)
      - `balance` (numeric)
      - `created_at` (timestamp with time zone)

  2. Security
    - Enable RLS on `monthly_escrow_balances` table
    - Add policy for authenticated users to manage their own data
*/

CREATE TABLE IF NOT EXISTS monthly_escrow_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  month text NOT NULL,
  year integer NOT NULL,
  balance numeric DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, month, year)
);

ALTER TABLE monthly_escrow_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own escrow balances"
  ON monthly_escrow_balances
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);