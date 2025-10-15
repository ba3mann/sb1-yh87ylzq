/*
  # Add Paid In Full field to transactions

  1. Changes
    - Add paid_in_full column to transactions table
    - Set default value to 'No'
    - Add check constraint to ensure only 'Yes' or 'No' values
*/

ALTER TABLE transactions
ADD COLUMN paid_in_full text NOT NULL DEFAULT 'No'
CHECK (paid_in_full IN ('Yes', 'No'));