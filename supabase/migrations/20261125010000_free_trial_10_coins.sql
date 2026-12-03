-- Set default 14-Day Free Trial new-user/org allowance to 10 coins
BEGIN;

UPDATE app.packages
SET
  monthly_coins = 10,
  description = 'Pilot evaluation package with 10 trial coins and 3 active property locks.',
  updated_at = now()
WHERE id = 'free_trial'
  AND monthly_coins = 60;

COMMIT;
