// Every route of the Worker, in one place. To add an area: write src/routes/<area>.js
// exporting `routes` (an array of { method, path, handler, signedIn }), import it here,
// and put its words in commons/pages/<area>.md (registered in PAGE_FILES in src/commons.js).
// Every route added here is walked by tests/accounts/terms-walk.test.js.
import * as home from './home.js';
import * as accounts from './accounts.js';
import * as terms from './terms.js';
import * as invitations from './invitations.js';
import * as agreements from './agreements.js';
import * as results from './results.js';
import * as admin from './admin.js';
import * as download from './download.js';
import * as marketplace from './marketplace.js';
import * as checkout from './checkout.js';
import * as afterSale from './after-sale.js';
import * as contribute from './contribute.js';
import * as providers from './providers.js';
import * as lookInside from './look-inside.js';
import * as docs from './docs.js';
import * as settings from './settings.js';

export const ROUTE_MODULES = { home, accounts, terms, invitations, agreements, results, admin, download, marketplace, checkout, afterSale, contribute, providers, lookInside, docs, settings };

export const ROUTES = Object.values(ROUTE_MODULES).flatMap((m) => m.routes);
