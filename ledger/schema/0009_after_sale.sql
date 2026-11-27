-- One impression per purchase from each of its two people: the buyer about the seller,
-- the seller about the buyer.
CREATE UNIQUE INDEX impression_one_per_purchase ON impression(sale_id, by_person_id) WHERE sale_id IS NOT NULL;
