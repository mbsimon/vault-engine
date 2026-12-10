import { afterEach, describe, expect, it } from 'vitest';
import { AnalyzerError, createAnalyzerRunner } from '../src/analyzer.js';
import { fm, makeTree, removeTrees, SOURCE_ANALYZER, SPAWNED_SOURCE_ANALYZER } from './helpers.js';

afterEach(removeTrees);

describe('Analyzer runner', () => {
  it('runs the Analyzer as its own process and reads its report', async () => {
    const root = await makeTree({ 'Projects/Alpha.md': fm({ type: 'project' }), 'Inbox.md': '# Inbox\n' });
    const spawned = await createAnalyzerRunner(SPAWNED_SOURCE_ANALYZER).discover(root, []);
    expect(spawned.inventory.markdown_files).toBe(2);
    expect(spawned.candidates.map(candidate => candidate.key)).toContain('type');
    // The kept test process reports exactly what a new process does.
    expect(await createAnalyzerRunner(SOURCE_ANALYZER).discover(root, [])).toEqual(spawned);
  }, 20_000);

  it('passes on the error the Analyzer reports', async () => {
    const runner = createAnalyzerRunner(SOURCE_ANALYZER);
    await expect(runner.discover('relative/path', [])).rejects.toBeInstanceOf(AnalyzerError);
  });

  it('says the Analyzer could not run when it exits without a report', async () => {
    const runner = createAnalyzerRunner({ executable: process.execPath, args: ['-e', 'console.error("boom"); process.exit(3)'] });
    await expect(runner.discover('/', [])).rejects.toThrow(new AnalyzerError('ANALYZER_FAILED', 'Vault Analyzer could not run: boom'));
  });

  it('says the Analyzer could not run when the program is missing', async () => {
    const runner = createAnalyzerRunner({ executable: '/nonexistent/vault-analyzer', args: [] });
    await expect(runner.discover('/', [])).rejects.toMatchObject({ code: 'ANALYZER_FAILED' });
  });
});
