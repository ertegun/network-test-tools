// Açılışta yeni sürüm denetlenir; varsa güncelleme önerisi ve indirme ilerlemesi gösterilir.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UpdateInfo } from '../../../shared/types';
import { errorMessage } from '../lib/format';
import { iconDownload } from './icons';
import { Alert, Button } from './ui';

export function UpdateBanner() {
  const { t } = useTranslation();
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [percent, setPercent] = useState(0);
  const [installing, setInstalling] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    void window.netkit.update.check().then(setUpdate);
    return window.netkit.update.onProgress(setPercent);
  }, []);

  if (!update) return null;

  const install = async () => {
    setError(undefined);
    setPercent(0);
    setInstalling(true);
    try {
      await window.netkit.update.install();
    } catch (err) {
      const message = errorMessage(err);
      setError(message === 'changeInProgress' ? t('update.busy') : t('update.failed', { error: message }));
    } finally {
      setInstalling(false);
    }
  };

  return (
    <Alert color="blue" icon={iconDownload} className="mb-4">
      <div className="flex flex-wrap items-center gap-3">
        <span>{t(update.canInstall ? 'update.available' : 'update.availableManual', { version: update.version })}</span>
        <Button size="sm" onClick={() => void install()} disabled={installing}>
          {installing && update.canInstall ? t('update.installing', { percent: Math.round(percent) }) : t(update.canInstall ? 'update.install' : 'update.openPage')}
        </Button>
        {!installing && (
          <Button size="sm" variant="text" color="gray" onClick={() => setUpdate(null)}>
            {t('update.later')}
          </Button>
        )}
      </div>
      {error && <div role="alert" className="mt-1 [overflow-wrap:anywhere]">{error}</div>}
    </Alert>
  );
}
