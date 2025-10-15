/*
  # Create reconciliations table

  1. New Tables
    - `reconciliations`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `month` (text)
      - `year` (integer)
      - `statement_balance` (numeric)
      - `cleared_balance` (numeric)
      - `difference` (numeric)
      - `is_balanced` (boolean)
      - `reconcile_date` (timestamp)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `reconciliations` table
    - Add policy for authenticated users to manage their own reconciliations
*/

CREATE TABLE IF NOT EXISTS reconciliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month text NOT NULL,
  year integer NOT NULL,
  statement_balance numeric NOT NULL DEFAULT 0,
  cleared_balance numeric NOT NULL DEFAULT 0,
  difference numeric NOT NULL DEFAULT 0,
  is_balanced boolean NOT NULL DEFAULT false,
  reconcile_date timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, month, year)
);

ALTER TABLE reconciliations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own reconciliations"
  ON reconciliations
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);