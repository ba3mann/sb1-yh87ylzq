/*
  # Add Fixed Monthly Expense field to categories

  1. Changes
    - Add fixed_monthly_expense column to categories table
    - Set default value to 'No'
    - Add check constraint to ensure only 'Yes' or 'No' values
*/

ALTER TABLE categories
ADD COLUMN fixed_monthly_expense text NOT NULL DEFAULT 'No'
CHECK (fixed_monthly_expense IN ('Yes', 'No'));