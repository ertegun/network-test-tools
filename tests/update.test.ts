import { describe, expect, it, vi } from 'vitest';
import { UpdateService, type UpdateDeps } from '../src/main/update';

function setup(opts: { platform?: NodeJS.Platform; available?: boolean; isBusy?: () => boolean } = {}) {
  const updater = {
    autoDownload: true,
    autoInstallOnAppQuit: true,
    checkForUpdates: vi.fn(async () => ({ isUpdateAvailable: opts.available ?? true, updateInfo: { version: '9.9.9' } })),
    downloadUpdate: vi.fn(async () => ['file']),
    quitAndInstall: vi.fn(),
  };
  const openReleases = vi.fn(async () => undefined);
  const service = new UpdateService({
    updater: updater as unknown as UpdateDeps['updater'],
    platform: opts.platform ?? 'win32',
    openReleases,
    isBusy: opts.isBusy ?? (() => false),
  });
  return { updater, openReleases, service };
}

describe('UpdateService', () => {
  it('yeni sürümü bildirir, kendiliğinden indirmez ve kurmaz', async () => {
    const { service, updater } = setup();
    expect(await service.check()).toEqual({ version: '9.9.9', canInstall: true });
    expect(updater.autoDownload).toBe(false);
    expect(updater.autoInstallOnAppQuit).toBe(false);
    expect(updater.downloadUpdate).not.toHaveBeenCalled();
  });

  it('yeni sürüm yoksa, dev çalışmada ve hata durumunda null', async () => {
    expect(await setup({ available: false }).service.check()).toBeNull();
    const { service, updater } = setup();
    updater.checkForUpdates.mockResolvedValueOnce(null as never);
    expect(await service.check()).toBeNull();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    updater.checkForUpdates.mockRejectedValueOnce(new Error('offline'));
    expect(await service.check()).toBeNull();
    log.mockRestore();
  });

  it('indirir, sessiz kurar ve yeniden başlatır', async () => {
    const { service, updater } = setup();
    await service.install();
    expect(updater.downloadUpdate).toHaveBeenCalledOnce();
    expect(updater.quitAndInstall).toHaveBeenCalledWith(true, true);
  });

  it('indirme başarısızsa uygulama kapanmaz', async () => {
    const { service, updater } = setup();
    updater.downloadUpdate.mockRejectedValueOnce(new Error('sha512 mismatch'));
    await expect(service.install()).rejects.toThrow('sha512 mismatch');
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
  });

  it('indirme sırasında ağ değişikliği başladıysa uygulama kapanmaz', async () => {
    let busy = false;
    const { service, updater } = setup({ isBusy: () => busy });
    updater.downloadUpdate.mockImplementationOnce(async () => {
      busy = true;
      return ['file'];
    });
    await expect(service.install()).rejects.toThrow('changeInProgress');
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
  });

  it('macOS: kurmaz, sürüm sayfasını açar', async () => {
    const { service, updater, openReleases } = setup({ platform: 'darwin' });
    expect(await service.check()).toEqual({ version: '9.9.9', canInstall: false });
    await service.install();
    expect(openReleases).toHaveBeenCalledOnce();
    expect(updater.downloadUpdate).not.toHaveBeenCalled();
  });
});
