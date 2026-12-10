/**
 * One long-lived Vault Analyzer for a test file (see SOURCE_ANALYZER in helpers.ts).
 *
 * Starting Node with tsx for every Analyzer run cost ~0.2 s locally and over a second on a
 * busy CI runner; an installer test makes up to eight runs, which pushed tests past their
 * timeout. This process loads Engine's Analyzer CLI from source once, then runs it for each
 * request. It still reaches the Analyzer only through the CLI entry point, in another
 * process, as the installer does.
 *
 * Protocol: one JSON request per stdin line, `{ id, args }`; one JSON reply per stdout
 * line, `{ id, code, stdout, stderr }`. It exits when stdin closes.
 */
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

interface AnalyzerCliModule {
  runAnalyzerCli(argv: string[], io: { stdout(value: string): void; stderr(value: string): void }): Promise<number>;
}

const cliPath = process.argv[2];
if (!cliPath) throw new Error('usage: analyzer-server.ts <path to the Analyzer cli.ts>');
const cli = await import(pathToFileURL(cliPath).href) as AnalyzerCliModule;

const lines = createInterface({ input: process.stdin });
lines.on('line', line => {
  const { id, args } = JSON.parse(line) as { id: number; args: string[] };
  let stdout = '';
  let stderr = '';
  const io = {
    stdout: (value: string) => { stdout += value; },
    stderr: (value: string) => { stderr += value; },
  };
  cli.runAnalyzerCli(args, io).then(
    code => ({ code, stdout, stderr }),
    (error: unknown) => ({ code: 1, stdout, stderr: `${stderr}${error instanceof Error ? error.stack ?? error.message : String(error)}` }),
  ).then(reply => process.stdout.write(`${JSON.stringify({ id, ...reply })}\n`));
});
lines.on('close', () => process.exit(0));
