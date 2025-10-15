/*
  # Add Escrow Target field to categories

  1. Changes
    - Add escrow_target column to categories table
    - Set default value to 0
    - Only used for categories with escrow = 'Yes'
*/

ALTER TABLE categories
ADD COLUMN escrow_target numeric DEFAULT 0;