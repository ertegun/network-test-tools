import { describe, expect, it, vi } from 'vitest';
import { validateRequest } from '../src/helper';
import type { Runner } from '../src/platform/exec';
import { runQuickCommand } from '../src/platform/quickCommand';
import { findQuickCommand, QUICK_COMMANDS } from '../src/shared/commands';
import en from '../src/renderer/src/locales/en.json';

describe('hızlı komutlar', () => {
  it('id\'ler tekil, her komutun açıklaması var, argümanlarda tırnak yok', () => {
    const ids = QUICK_COMMANDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of QUICK_COMMANDS) {
      expect((en.commands.items as Record<string, string>)[c.id], c.id).toBeTruthy();
      // Windows betiğinde tek tırnakla sarılır; tırnak sabiti bozabilir.
      expect(c.steps.flat().join(' '), c.id).not.toMatch(/['"`$;&|]/);
    }
    for (const os of ['win32', 'darwin', 'linux']) expect(QUICK_COMMANDS.some((c) => c.os === os)).toBe(true);
  });

  it('yalnızca bu sistemin bilinen komutu bulunur', () => {
    expect(findQuickCommand('winFlushDns', 'win32')?.steps).toEqual([['ipconfig', '/flushdns']]);
    expect(findQuickCommand('winFlushDns', 'linux')).toBeUndefined();
    expect(findQuickCommand('calc', 'win32')).toBeUndefined();
    expect(findQuickCommand({ id: 'winFlushDns' }, 'win32')).toBeUndefined();
  });

  it('yardımcı yalnızca bu sistemin yönetici komutunu kabul eder', () => {
    const admin = QUICK_COMMANDS.find((c) => c.os === process.platform && c.admin)!;
    const plain = QUICK_COMMANDS.find((c) => c.os === process.platform && !c.admin)!;
    expect(validateRequest({ op: 'command.run', params: { id: admin.id } })).toMatchObject({ ok: true });
    expect(validateRequest({ op: 'command.run', params: { id: plain.id } })).toMatchObject({ ok: false });
    expect(validateRequest({ op: 'command.run', params: { id: 'calc.exe' } })).toMatchObject({ ok: false });
    expect(validateRequest({ op: 'command.run', params: { id: admin.id, args: ['x'] } })).toMatchObject({ ok: false });
  });

  it('adımlar sırayla çalışır, ilk hatada durur; Windows\'ta PowerShell üzerinden', async () => {
    const runner = vi.fn<Runner>().mockResolvedValueOnce({ stdout: 'a\n', stderr: '', code: 0 }).mockResolvedValueOnce({ stdout: '', stderr: 'err', code: 5 });
    const c = { id: 'x', os: 'darwin' as const, steps: [['one'], ['two', '-x'], ['three']] };
    expect(await runQuickCommand(c, 'darwin', runner)).toEqual({ code: 5, output: 'a\nerr' });
    expect(runner.mock.calls.map((call) => [call[0], call[1]])).toEqual([['one', []], ['two', ['-x']]]);

    const win = vi.fn<Runner>().mockResolvedValue({ stdout: 'ok', stderr: '', code: 0 });
    await runQuickCommand(findQuickCommand('winFlushDns', 'win32')!, 'win32', win);
    expect(win.mock.calls[0][0]).toBe('powershell.exe');
    expect(win.mock.calls[0][1].at(-1)).toContain("& 'ipconfig' '/flushdns'");
  });
});
