// Uygulama içi güncelleme: GitHub Releases'taki son sürüm denetlenir; kullanıcı isterse indirilir, kurulur ve uygulama yeniden açılır.

import type { AppUpdater } from 'electron-updater';
import type { UpdateInfo } from '../shared/types';

export const RELEASES_URL = 'https://github.com/ertegun/network-test-tools/releases/latest';

export interface UpdateDeps {
  updater: Pick<AppUpdater, 'autoDownload' | 'autoInstallOnAppQuit' | 'checkForUpdates' | 'downloadUpdate' | 'quitAndInstall'>;
  platform: NodeJS.Platform;
  openReleases: () => Promise<void>;
  /** Onay bekleyen ağ değişikliği varken uygulama kapatılmaz. */
  isBusy: () => boolean;
}

export class UpdateService {
  constructor(private readonly deps: UpdateDeps) {
    // İndirme ve kurulum yalnızca kullanıcı isteyince başlar.
    deps.updater.autoDownload = false;
    deps.updater.autoInstallOnAppQuit = false;
  }

  /** Yeni sürüm yoksa, paketlenmemiş (dev) çalışmada ya da denetim başarısızsa (ör. çevrimdışı) null. */
  async check(): Promise<UpdateInfo | null> {
    try {
      const r = await this.deps.updater.checkForUpdates();
      if (!r?.isUpdateAvailable) return null;
      // shortcut: macOS uygulama içi kurulumu Apple sertifikası ister (paket ad-hoc imzalı); sertifika alınınca true yapılıp zip hedefi eklenir.
      return { version: r.updateInfo.version, canInstall: this.deps.platform !== 'darwin' };
    } catch (err) {
      console.error('Güncelleme denetlenemedi:', err);
      return null;
    }
  }

  async install(): Promise<void> {
    if (this.deps.platform === 'darwin') return this.deps.openReleases();
    this.assertIdle();
    await this.deps.updater.downloadUpdate();
    // İndirme sürerken ağ değişikliği başlatılmış olabilir.
    this.assertIdle();
    this.deps.updater.quitAndInstall(true, true);
  }

  private assertIdle() {
    if (this.deps.isBusy()) throw new Error('changeInProgress');
  }
}
