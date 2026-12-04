// Hızlı komutlar: sık kullanılan ağ komutları, açıklamaları ve çalıştır butonu.
// Başka işletim sisteminin komutları başvuru için gösterilir; çalıştırılamaz.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { commandLine, QUICK_COMMANDS, type CommandOs } from '../../../shared/commands';
import { iconCopy, iconPlay, iconShield } from '../components/icons';
import { Alert, Button, Card, Chip, Icon, IconButton, Select } from '../components/ui';
import { errorMessage } from '../lib/format';

type Shown = { ok: boolean; code?: number; text: string };

export default function Commands() {
  const { t } = useTranslation();
  const current = window.netkit.platform;
  const [os, setOs] = useState<CommandOs>(current);
  const [running, setRunning] = useState<string>();
  const [results, setResults] = useState<Record<string, Shown>>({});

  const run = async (id: string) => {
    setRunning(id);
    let shown: Shown;
    try {
      const r = await window.netkit.commands.run(id);
      if (r.ok) shown = { ok: r.output.code === 0, code: r.output.code, text: r.output.output.trim() || t('commands.noOutput') };
      else shown = { ok: false, text: r.code === 'cancelled' ? t('common.cancelledByUser') : r.message };
    } catch (err) {
      shown = { ok: false, text: errorMessage(err) };
    }
    setResults((prev) => ({ ...prev, [id]: shown }));
    setRunning(undefined);
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-[0_1_14rem]">
            <Select<CommandOs>
              label={t('commands.os')}
              value={os}
              onChange={setOs}
              options={(['win32', 'darwin', 'linux'] as const).map((v) => ({ value: v, label: t(`commands.osName.${v}`) }))}
            />
          </div>
          <p className="min-w-0 flex-[1_1_20rem] text-sm text-gray-600 dark:text-gray-400">{t('commands.help')}</p>
        </div>
        {os !== current && (
          <Alert color="amber" className="mt-3">
            {t('commands.otherOs', { os: t(`commands.osName.${os}`) })}
          </Alert>
        )}
      </Card>

      <Card>
        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
          {QUICK_COMMANDS.filter((c) => c.os === os).map((c) => {
            const line = commandLine(c);
            const r = results[c.id];
            return (
              <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-[1_1_20rem]">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-gray-100 px-2 py-0.5 font-mono text-sm [overflow-wrap:anywhere] dark:bg-gray-800">{line}</code>
                      {c.admin && <Chip value={t('commands.admin')} color="amber" />}
                    </div>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{t(`commands.items.${c.id}`)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconButton icon={iconCopy} label={t('common.copy')} onClick={() => void navigator.clipboard.writeText(line)} />
                    <Button size="sm" onClick={() => void run(c.id)} disabled={os !== current || running !== undefined} loading={running === c.id}>
                      {running !== c.id && <Icon icon={c.admin ? iconShield : iconPlay} className="h-4 w-4" />}
                      {t(c.admin ? 'commands.runAdmin' : 'commands.run')}
                    </Button>
                  </div>
                </div>
                {r && (
                  <div className="mt-2">
                    <div className={`mb-1 text-xs ${r.ok ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                      {r.code === undefined ? t('commands.failed') : t('commands.exitCode', { code: r.code })}
                    </div>
                    <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded bg-gray-900 p-3 font-mono text-xs text-gray-100 [overflow-wrap:anywhere]">{r.text}</pre>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
