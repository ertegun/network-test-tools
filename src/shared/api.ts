// Preload'un renderer'a açtığı API'nin tipi. Renderer yalnızca bu yüzeyi görür;
// Node.js, Electron ya da dosya sistemine doğrudan erişemez.

import type { QuickRunResult } from './commands';
import type { PingSample } from './ping';
import type {
  ChangeStatus,
  ContextStrip,
  DnsEntry,
  HostsGroup,
  HostsView,
  Ipv4Config,
  NetProfile,
  NetworkSnapshot,
  PendingChangeJournal,
  PrivilegedResult,
  ScanFinished,
  ScanProgress,
  ScanRequest,
  Settings,
  SmtpRequest,
  SmtpTestRecord,
  SmtpTestResult,
  TorSetupStatus,
  UpdateInfo,
} from './types';

export type Unsubscribe = () => void;

export interface ConfigValidation {
  errors: string[];
  /** Hedef IP başka bir cihazdan yanıt veriyorsa true. */
  conflict: boolean;
}

export interface NetkitApi {
  platform: 'win32' | 'darwin' | 'linux';
  network: {
    snapshot(): Promise<NetworkSnapshot>;
    refreshSnapshot(): Promise<NetworkSnapshot>;
    refreshPublicIp(): Promise<NetworkSnapshot>;
    onChange(cb: (s: NetworkSnapshot) => void): Unsubscribe;
  };
  scan: {
    start(req: ScanRequest): Promise<{ scanId: string; total: number; context: ContextStrip }>;
    stop(scanId: string): Promise<void>;
    onProgress(cb: (batch: ScanProgress[]) => void): Unsubscribe;
    onFinished(cb: (f: ScanFinished) => void): Unsubscribe;
  };
  ping: {
    /** IPv4 adresi ya da alan adını saniyede bir ping'ler; hata kodları diagnosis.errors altında. */
    start(target: string): Promise<{ target: string; ip: string }>;
    stop(ip: string): Promise<void>;
    onSample(cb: (s: PingSample) => void): Unsubscribe;
  };
  config: {
    support(): Promise<{ supported: boolean; reason?: string }>;
    read(iface: string): Promise<Ipv4Config>;
    validate(iface: string, cfg: Ipv4Config): Promise<ConfigValidation>;
    apply(iface: string, cfg: Ipv4Config): Promise<ChangeStatus>;
    currentStatus(): Promise<ChangeStatus | undefined>;
    confirm(): Promise<boolean>;
    revert(): Promise<boolean>;
    onStatus(cb: (s: ChangeStatus) => void): Unsubscribe;
    pendingRecovery(): Promise<PendingChangeJournal | null>;
    recover(): Promise<PrivilegedResult>;
    dismissRecovery(): Promise<void>;
    profiles(): Promise<NetProfile[]>;
    saveProfile(p: NetProfile): Promise<NetProfile[]>;
    deleteProfile(name: string): Promise<NetProfile[]>;
  };
  tor: {
    /** Docker'ı kontrol edip sabit adlı Tor container'ını başlatır (yoksa oluşturur). */
    start(): Promise<TorSetupStatus>;
    /** Docker Desktop indirme sayfasını varsayılan tarayıcıda açar (sabit adres). */
    openDockerDownload(): Promise<void>;
  };
  dns: {
    /** Hazır kayıtlar ve kullanıcı kayıtları. */
    list(): Promise<DnsEntry[]>;
    /** Ekler ya da (id varsa) günceller; geçersizse hata kodları virgülle ayrılmış Error. */
    save(entry: { id?: string; name: string; primary: string; secondary?: string }): Promise<DnsEntry[]>;
    remove(id: string): Promise<DnsEntry[]>;
    /** Yalnızca DNS'i değiştirir (boş liste: DHCP); durum config.onStatus ile gelir, onay config.confirm ile. */
    apply(iface: string, dns: string[]): Promise<ChangeStatus>;
  };
  hosts: {
    view(): Promise<HostsView>;
    saveGroups(groups: HostsGroup[]): Promise<HostsView>;
    apply(): Promise<PrivilegedResult>;
    removeAll(): Promise<PrivilegedResult>;
    restore(backupId: string): Promise<PrivilegedResult>;
  };
  smtp: {
    records(): Promise<SmtpTestRecord[]>;
    test(req: SmtpRequest): Promise<SmtpTestResult>;
    clear(): Promise<SmtpTestRecord[]>;
  };
  commands: {
    /** Hızlı komutlar listesinden (shared/commands.ts) bu sistemin bir komutunu çalıştırır; yönetici komutları yetki ister. */
    run(id: string): Promise<QuickRunResult>;
  };
  settings: {
    get(): Promise<Settings>;
    set(patch: Partial<Settings>): Promise<Settings>;
    systemLocale(): Promise<string>;
  };
  update: {
    /** Çalışan uygulamanın sürümü. */
    current(): Promise<string>;
    /** Yeni sürüm yoksa ya da denetlenemediyse null. */
    check(): Promise<UpdateInfo | null>;
    /** İndirir, kurar ve uygulamayı yeniden başlatır; macOS'ta sürüm sayfasını açar. */
    install(): Promise<void>;
    /** İndirme yüzdesi (0-100). */
    onProgress(cb: (percent: number) => void): Unsubscribe;
  };
}
