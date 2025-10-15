/*
  # Add description field to transactions

  1. Changes
    - Add description column to transactions table
    - Set default value to empty string
    - Make the field optional
*/

ALTER TABLE transactions
ADD COLUMN description text DEFAULT '';