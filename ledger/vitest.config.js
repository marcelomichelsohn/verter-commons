import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Imports .md and .css files as plain text, the way wrangler's Text rule does in the Worker.
// A .css file is moved to a virtual id that doesn't end in .css first, so Vitest's own CSS
// handling (which empties every .css module) never sees it.
const CSS_TEXT = '\0css-text:';
const markdownAsText = {
  name: 'markdown-as-text',
  enforce: 'pre',
  async resolveId(source, importer) {
    if (!source.endsWith('.css') || !importer) return null;
    const resolved = await this.resolve(source, importer, { skipSelf: true });
    return resolved ? `${CSS_TEXT}${resolved.id}.text` : null;
  },
  load(id) {
    const file = id.startsWith(CSS_TEXT) ? id.slice(CSS_TEXT.length, -'.text'.length) : id.split('?')[0];
    if (!file.endsWith('.md') && !file.endsWith('.css')) return null;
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
