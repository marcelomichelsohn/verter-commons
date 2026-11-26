# What each agreement decides

Each agreement sets these in writing at the start, in this order. The price comes first. Then the part paid in money. What is left of the price gets a percentage added for waiting, and that total is paid in revenue share, in goods or services, or in both. Each amount comes from the one before, so the agreement form works the numbers out as the provider types and won't accept numbers that don't add up. A line marked "optional" can be left empty, and a line marked "worked out" is filled in by the form. A line with "with a revenue share", "with goods or services" or "when part of the price isn't paid in money" is required when the agreement has that part. A line marked "before" a date is only for agreements signed before it. Every other line is required. The provider writes the agreement, the client reads it and signs, and any change later needs both signatures.

The examples are made up: a designer (the provider) and a baker who works on her own (the client).

## The work and the price
- **What the provider does** (`what_provider_does`, text): the work, in the provider's own words. Example: "A new online shop, the ordering system behind it, and three months of help with marketing." in force since: 2026-11-25
- **The price** (`price`, money): an amount in money, based on the value of the work, not on the provider's hours. Example: R$ 7,500, because the two agreed the work would bring the bakery an extra R$ 37,500 a year and the baker was willing to pay a fifth of that. in force since: 2026-11-13
- **What counts as the client's business** (`client_business`, text): the income the revenue share is calculated on. If the client has more than one source of income, the two agree on which ones count. Example: "Everything the bakery sells, in the shop and online." in force since: 2026-11-13

## The part paid in money
- **The part paid in money** (`money_part`, money): some money is always required; 20% of the price is a suggestion, open to negotiation. Example: R$ 1,500. in force since: 2026-11-21
- **When the money is paid** (`money_installments`, installments): all at once, or in installments, each with its amount and date. The installments add up to the part paid in money. Example: three installments of R$ 500, on the 5th of each month. in force since: 2026-11-21
- **If a money installment is late** (`late_money_rule`, text): what the two agreed. If they leave it as it is, the default applies. Example: "1% a month from the due date, or the installment moves into revenue share." in force since: 2026-11-23

## What is left, with a percentage added
What is left is the price minus the part paid in money. When nothing is left, the agreement skips the next sections and goes straight to the end date.

- **The total not paid in money** (`not_in_money_total`, money, when part of the price isn't paid in money): what is left, plus a percentage added for the risk the provider takes by waiting. The two can agree on the percentage or on the total; the agreement records the total. Example: R$ 6,000 is left; with 20% added, the total is R$ 7,200. in force since: 2026-11-13

## How the total is paid
- **Goods or services: the unit** (`goods_unit`, text, with goods or services): what one unit is. Example: "a breakfast box". in force since: 2026-11-13
- **Goods or services: the price of a unit** (`goods_unit_price`, money, with goods or services): the client's own price on the day they sign. Example: R$ 50. in force since: 2026-11-13
- **Goods or services: how many units** (`goods_units`, number, with goods or services): fixed at the start; it doesn't change if the price goes up. The units can't be worth more than the total not paid in money. Example: 60 boxes, worth R$ 3,000. in force since: 2026-11-13
- **The revenue share's total** (`share_cap`, money, worked out): the total not paid in money, minus what the goods or services are worth. The revenue share runs until the client has paid it. Example: R$ 7,200 − R$ 3,000 = R$ 4,200. in force since: 2026-11-13

## The revenue share
- **The percentage** (`share_percent`, percent, with a revenue share): the minimum share of what each month brings in above the baseline. The client can pay more in any month, never less. Example: 20%. in force since: 2026-11-13
- **The share is calculated on** (`share_counted_on`, choice: revenue | net profit, with a revenue share): which of the two figures in the client's report the share is calculated on. Example: revenue. in force since: 2026-11-25
- **The baseline** (`baseline`, money, with a revenue share): the monthly amount above which the revenue share applies, worked out with the client from a period they agree on (one or two years when income swings a lot). Without it, the paid work doesn't start. Example: R$ 12,000 a month. in force since: 2026-11-13
- **The day the month's share is paid** (`share_pay_day`, day of the month, with a revenue share): when a month ends above the baseline, the client pays that month's share by this day of the next month. Example: the 15th. in force since: 2026-11-23

## The monthly report
- **Who sends the report** (`report_by`, choice: the client | the provider, with a revenue share): the client, or the provider when the provider keeps the client's books; then the client only reads it. Example: the provider. in force since: 2026-11-26
- **The day the report is due** (`report_day`, day of the month, with a revenue share): by this day each month, last month's report is sent. It has one figure, the one the share is worked out from: the month's revenue or its net profit, whichever this agreement chose. Example: the 10th. in force since: 2026-11-26

## Running costs
The client pays the costs of running what the provider builds (websites, AI plans, apps) directly. An agreement signed before 23 November 2026 can have a monthly fee for them instead:

- **The monthly fee** (`monthly_fee`, money, optional, before 2026-11-23): paid by the client for the cost of running what the provider builds for them. Example: R$ 60. in force since: 2026-11-13
- **What the fee covers** (`fee_covers`, text, optional, before 2026-11-23): Example: "The shop's software, the AI plan and the web domain." in force since: 2026-11-13
- **The fee starts** (`fee_from`, date, optional, before 2026-11-23): Example: 1 Dec 2026. in force since: 2026-11-13
- **The fee ends** (`fee_until`, date, optional, before 2026-11-23): Example: the end date of the agreement. in force since: 2026-11-13

## The end
- **The end date** (`end_date`, date): Example: 1 Jun 2027. in force since: 2026-11-13
- **Reaching the goal** (`goal`, text, optional): the result that ends the agreement early, and how long the client has to keep it up for it to count. Example: "300 orders a week, on average, for six weeks in a row." in force since: 2026-11-13
- **Ends earlier if** (`ends_earlier_if`, text, optional): anything else that ends the agreement before the end date. Example: "The baker moves to another city." in force since: 2026-11-25
- **If the business closes** (`if_business_closes`, text): what the two agreed. If they leave it as it is, the default applies. in force since: 2026-11-19

## Anything else
- **Other terms** (`other_terms`, text, optional): whatever else the two agreed, in their own words. Example: "The bakery's website names the designer as its maker." in force since: 2026-11-25

## An agreement signed before it was recorded here
- **Signed outside the system on** (`signed_outside_on`, date, optional): for an agreement the two signed somewhere else. The original is attached, and the agreement's page says it was signed outside the system on that date; the page never shows a signature that wasn't made in the system. The rules that came into force after that day don't apply to it. in force since: 2026-11-25

A project the two take on together (a book or a retreat, for example) can have its own agreement, separate from the main one.

An agreement can be written in any language. The system's own words are in English.
