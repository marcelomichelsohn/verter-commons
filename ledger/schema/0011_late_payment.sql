-- A payment that arrives after its units are gone (the hold had run out and someone
-- else took them) writes no sale. The hold keeps the moment, so the admin can see it
-- and return the payment.
ALTER TABLE hold ADD COLUMN paid_without_units_at TEXT;
