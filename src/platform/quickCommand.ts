// Hızlı komut çalıştırma (bkz. shared/commands.ts). Komutlar sabit listeden gelir.

import type { QuickCommand, QuickCommandResult } from '../shared/commands';
import { run, type Runner } from './exec';

const TIMEOUT_MS = 90_000;
const MAX_OUTPUT_CHARS = 200_000;

/**
 * Windows'ta komutlar çıktıyı OEM kod sayfasında (ör. 857) yazar ve konsolsuz süreçte bu değiştirilemez.
 * PowerShell çıktıyı doğru kod sayfasıyla okur, sonra UTF-8 olarak yazar. Argümanlar tek tırnaklı sabitlerdir.
 */
export const win32Script = (argv: readonly string[]) =>
  `$o = & ${argv.map((a) => `'${a}'`).join(' ')} 2>&1 | ForEach-Object { "$_" } | Out-String; $c = $LASTEXITCODE; ` +
  `[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Console]::Out.Write($o); exit $c`;

export async function runQuickCommand(c: QuickCommand, os: string = process.platform, runner: Runner = run): Promise<QuickCommandResult> {
  let output = '';
  let code = 0;
  for (const [cmd, ...args] of c.steps) {
    const r =
      os === 'win32'
        ? await runner('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', win32Script([cmd, ...args])], { timeoutMs: TIMEOUT_MS })
        : await runner(cmd, args, { timeoutMs: TIMEOUT_MS });
    output += r.stdout + r.stderr;
    code = r.code;
    if (code !== 0) break;
  }
  return { code, output: output.length > MAX_OUTPUT_CHARS ? output.slice(-MAX_OUTPUT_CHARS) : output };
}
