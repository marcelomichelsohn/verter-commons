// What a provider received through the ledger, for the 2% suggestion: money
// installments, revenue-share payments, and the goods and services sold, used or given
// away (sales at what the buyer paid; units used or given at the client's price).
//   agreements  [{ version (the one in force), entries (the ones that count) }]
// Returns integer cents.
export function receivedThroughLedger(agreements) {
  let total = 0;
  for (const { version, entries } of agreements) {
    const unitPrice = version?.goods_unit_price ?? 0;
    for (const e of entries) {
      if (e.kind === 'money installment' || e.kind === 'revenue-share payment' || e.kind === 'sale') total += e.amount ?? 0;
      else if (e.kind === 'unit used' || e.kind === 'unit given') total += (e.units ?? 0) * unitPrice;
    }
  }
  return total;
}

// The suggested 2%, rounded down to the cent.
export const twoPercentOf = (cents) => Math.floor((cents * 2) / 100);
