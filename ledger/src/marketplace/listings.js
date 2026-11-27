// What the marketplace pages share: who is in the marketplace, finding a listing with
// its people, whether buying is open for it, and how many units a buyer can take now.
import { findById } from '../accounts/people.js';

// Everyone with an account is in the marketplace: providers and clients from their
// first day, anyone else by a provider's invitation (commons/rules/hard-lines.md).
export const inMarketplace = (p) => Boolean(p) && (p.is_provider === 1 || p.is_client === 1 || p.is_market === 1);

const rowId = (text) => (/^[1-9]\d{0,15}$/.test(text ?? '') ? Number(text) : null);
export const idFrom = (text) => rowId(String(text ?? ''));

// A listing with the agreement it comes from and its people, or null.
export async function findListing(db, idText) {
  const id = idFrom(idText);
  if (id === null) return null;
  const listing = await db.prepare('SELECT * FROM listing WHERE id = ?').bind(id).first();
  if (!listing) return null;
  const agreement = await db.prepare('SELECT id, provider_id, client_id FROM agreement WHERE id = ?').bind(listing.agreement_id).first();
  const seller = await findById(db, listing.seller_id);
  const client = await findById(db, agreement.client_id);
  return { listing, agreement, seller, client };
}

// Buying is closed during the alpha on a listing from an agreement with a real person:
// either of its two people not labelled made up.
export const withRealPerson = (found) => found.seller.made_up !== 1 || found.client.made_up !== 1;

// A hold still open: not paid, not given up, not run out of time.
export const OPEN_HOLD = "h.sale_id IS NULL AND h.released_at IS NULL AND h.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

// Units being paid for right now on a listing.
export async function heldUnits(db, listingId) {
  const row = await db.prepare(`SELECT COALESCE(SUM(h.units), 0) AS units FROM hold h WHERE h.listing_id = ? AND ${OPEN_HOLD}`).bind(listingId).first();
  return row.units;
}

// Units a buyer can take now: what the listing still has, minus what others are paying for.
export const availableUnits = async (db, listing) => (listing.closed_at ? 0 : Math.max(0, listing.units_left - await heldUnits(db, listing.id)));
