// Every guard throws this, so a caller (and the wrong-case runner) can tell a
// guard stopping something from any other failure. Messages name the rule broken,
// never an agreement's details.
export class GuardError extends Error {
  constructor(rule, message) {
    super(`[${rule}] ${message}`);
    this.name = 'GuardError';
    this.rule = rule;
  }
}
