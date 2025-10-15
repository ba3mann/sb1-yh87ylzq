/*
  # Add escrow field to categories

  1. Changes
    - Add escrow column to categories table
    - Set default value to 'No'
    - Add check constraint to ensure only 'Yes' or 'No' values
*/

ALTER TABLE categories
ADD COLUMN escrow text NOT NULL DEFAULT 'No'
CHECK (escrow IN ('Yes', 'No'));