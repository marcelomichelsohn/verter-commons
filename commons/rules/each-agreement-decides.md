# What each agreement decides

Each agreement sets these in writing at the start. The agreement form asks for them in this order: one line here is one field there. The provider writes the agreement, the client reads it and signs, and any change later needs both signatures.

The examples are made up: a designer (the provider) and a baker who works on her own (the client).

Each line gives the field's name, what it means, an example, and the date the field came into force.

## The work and the price
- **What the provider does** (`what_provider_does`, text): the work, in the provider's own words. Example: "A new online shop, the ordering system behind it, and three months of help with marketing." in force since: 25/11/2026
- **The price** (`price`, money): an amount in money, based on the value of the work. Example: R$ 7,500, because the two agreed the work would bring the bakery an extra R$ 37,500 a year and the baker was willing to pay a fifth of that. in force since: 13/11/2026
- **What counts as the client's business** (`client_business`, text): the income the revenue share is calculated on. If the client has more than one source of income, the provider and the client agree on which ones count. Example: "Everything the bakery sells, in the shop and online." in force since: 13/11/2026

## The part paid in money
- **The part paid in money** (`money_part`, money): some money is always required; 20% of the price is a suggestion, open to negotiation. Example: R$ 1,500. in force since: 21/11/2026
- **When the money is paid** (`money_installments`, installments): all at once, or in installments, each with its amount and date. Example: three installments of R$ 500, on the 5th of each month. in force since: 21/11/2026
- **If a money installment is late** (`late_money_rule`, text): what the two agreed. If they leave it as it is, the default applies. Example: "1% a month from the due date, or the installment moves into revenue share." in force since: 23/11/2026

## The part not paid in money
An agreement fills in only the lines it needs: the revenue share lines stay empty when there is no revenue share, and the goods lines stay empty when there are no goods or services.

- **The percentage added to the part not paid in money** (`added_percent`, percent, optional): for the risk the provider takes by waiting. Example: 20%, so the R$ 6,000 not paid in money became R$ 7,200. in force since: 13/11/2026
- **The revenue share** (`share_percent`, percent, optional): the minimum share of each month's amount above the baseline. The client can pay more in any month, never less. Example: 20%. in force since: 13/11/2026
- **The share is calculated on** (`share_counted_on`, choice: revenue | net profit, optional): which of the two figures in the client's report the share is calculated on. Example: revenue. in force since: 25/11/2026
- **The baseline** (`baseline`, money, optional): the monthly amount above which the revenue share applies, worked out with the client from a period they agree on (one or two years when income swings a lot). Example: R$ 12,000 a month. in force since: 13/11/2026
- **The revenue share runs up to an amount** (`share_cap`, money, optional): the total the client pays in revenue share. Example: R$ 4,200. in force since: 13/11/2026
- **Or for a set time** (`share_months`, number, optional): instead of an amount, a number of months. Example: the first 12 months above the baseline. in force since: 13/11/2026
- **The day the month's share is paid** (`share_pay_day`, day of the month, optional): when a month ends above the baseline, the client pays that month's share by this day of the next month. Example: the 15th. in force since: 23/11/2026
- **Goods or services: the unit** (`goods_unit`, text, optional): what one unit is. Example: "a breakfast box". in force since: 13/11/2026
- **Goods or services: how many units** (`goods_units`, number, optional): fixed at the start; it doesn't change if the price goes up. Example: 60. in force since: 13/11/2026
- **Goods or services: the price of a unit** (`goods_unit_price`, money, optional): the client's own price on the day they sign. Example: R$ 50. in force since: 13/11/2026

## The client's report
- **The day the client sends the financial report** (`report_day`, day of the month, optional): by this day each month, the client (or the provider, if the provider keeps the client's books) sends last month's report: revenue, costs, taxes, net profit. Example: the 10th. in force since: 24/11/2026

## The monthly fee
- **The monthly fee** (`monthly_fee`, money, optional): paid by the client for the cost of running what the provider builds for them. Example: R$ 60. in force since: 13/11/2026
- **What the fee covers** (`fee_covers`, text, optional): Example: "The shop's software, the AI plan and the web domain." in force since: 13/11/2026
- **The fee starts** (`fee_from`, date, optional): Example: 1 Dec 2026. in force since: 13/11/2026
- **The fee ends** (`fee_until`, date, optional): Example: the end date of the agreement. in force since: 13/11/2026

## The end
- **Reaching the goal** (`goal`, text, optional): the result that ends the agreement early, and how long the client has to keep it up for it to count. Example: "300 orders a week, on average, for six weeks in a row." in force since: 13/11/2026
- **The end date** (`end_date`, date): Example: 1 Jun 2027. in force since: 13/11/2026
- **Ends earlier if** (`ends_earlier_if`, text, optional): anything else that ends the agreement before the end date. Example: "The baker moves to another city." in force since: 25/11/2026
- **If the business closes** (`if_business_closes`, text): what the two agreed. If they leave it as it is, the default applies. in force since: 19/11/2026

## Anything else
- **Other terms** (`other_terms`, text, optional): whatever else the two agreed, in their own words. Example: "The bakery's website names the designer as its maker." in force since: 25/11/2026

## An agreement signed before it was recorded here
- **Signed outside the system on** (`signed_outside_on`, date, optional): for an agreement the two signed somewhere else. The original is attached, and the agreement's page says it was signed outside the system on that date; the page never shows a signature that wasn't made in the system. in force since: 25/11/2026

A project the two take on together (a book or a retreat, for example) can have its own agreement, separate from the main one.

An agreement can be written in any language. The system's own words are in English.
