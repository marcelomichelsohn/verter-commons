import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Imports .md files as plain text, the way wrangler's Text rule does in the Worker.
const markdownAsText = {
  name: 'markdown-as-text',
  enforce: 'pre',
  load(id) {
    const file = id.split('?')[0];
    if (!file.endsWith('.md')) return null;
    return `export default ${JSON.stringify(readFileSync(file, 'utf8'))};`;
  },
};

// The deliberately wrong cases run only through tests/run-wrong.js, which sets this.
const wrongCases = process.env.LEDGER_WRONG_CASES === '1';

export default defineConfig({
  plugins: [markdownAsText],
  test: {
    include: wrongCases ? ['tests/**/*.wrong.test.js'] : ['tests/**/*.test.js'],
    exclude: wrongCases ? ['**/node_modules/**'] : ['**/node_modules/**', 'tests/**/*.wrong.test.js'],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
