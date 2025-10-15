/*
  # Create monthly income budgets table

  1. New Tables
    - `monthly_income_budgets`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `month` (integer, 0-11 for Jan-Dec)
      - `year` (integer)
      - `income_budget` (numeric, default 0)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `monthly_income_budgets` table
    - Add policy for authenticated users to manage their own income budgets

  3. Constraints
    - Unique constraint on user_id, month, year combination
    - Check constraint for valid month range (0-11)
*/

CREATE TABLE IF NOT EXISTS monthly_income_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  month integer NOT NULL,
  year integer NOT NULL,
  income_budget numeric DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT monthly_income_budgets_month_check CHECK (month >= 0 AND month <= 11),
  CONSTRAINT monthly_income_budgets_user_month_year_key UNIQUE (user_id, month, year)
);

ALTER TABLE monthly_income_budgets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own income budgets"
  ON monthly_income_budgets
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Add foreign key constraint
ALTER TABLE monthly_income_budgets 
ADD CONSTRAINT monthly_income_budgets_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;