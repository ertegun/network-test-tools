// Main, preload ve renderer arasında paylaşılan veri tipleri (yalnızca tip; çalışma zamanı kodu yok).

export type IfaceKind = 'ethernet' | 'wifi' | 'vpn' | 'loopback' | 'other';

export interface IfaceAddress {
  address: string;
  netmask: string;
  cidr: string | null;
}

export interface NetInterface {
  name: string;
  description?: string;
  kind: IfaceKind;
  /** VPN/sanal arayüz işareti (M1). */
  virtual: boolean;
  up: boolean;
  mac?: string;
  ipv4: IfaceAddress[];
  ipv6: IfaceAddress[];
  gateway?: string;
  dns: string[];
  dhcp?: boolean;
  /** DHCP kira süresinin kalan kısmı (sn). */
  leaseSeconds?: number;
}

export interface PublicIpInfo {
  ip: string;
  serviceId: string;
  serviceHost: string;
  queriedAt: string;
  /** Public IP sorgusunun çıktığı yerel arayüz. */
  interfaceName?: string;
}

export interface NetworkSnapshot {
  hostname: string;
  interfaces: NetInterface[];
  publicIp?: PublicIpInfo;
  publicIpError?: string;
  publicIpDisabled?: boolean;
  updatedAt: string;
}

/** proxyError: proxy'nin kendisine ulaşılamadı; "kapalı" anlamına gelmez. Proxy üzerinden yanıtsız kalan port "filtered" olur. */
export type PortState = 'open' | 'closed' | 'filtered' | 'proxyError';

/** direct: işletim sisteminin yönlendirmesi (isteğe bağlı kaynak IP); tor: yerel Tor SOCKS5 proxy'si. */
export type ScanPath = 'direct' | 'tor';

/** Tor'un Docker ile kurulumu: sabit container adı ve `docker` argümanları (arayüzde kopyalanabilir komut olarak da gösterilir). */
export const TOR_CONTAINER = 'netkit-tor';
export const TOR_DOCKER_RUN_ARGS = ['run', '-d', '--name', TOR_CONTAINER, '--restart', 'unless-stopped', '-p', '127.0.0.1:9050:9050', 'osminogin/tor-simple'] as const;

export type TorSetupStatus = { state: 'running' } | { state: 'notInstalled' } | { state: 'daemonOff' } | { state: 'error'; message: string };

export interface PortResult {
  port: number;
  state: PortState;
  ms: number;
  service?: string;
}

export interface ContextStrip {
  timestamp: string;
  timeZone: string;
  hostname: string;
  target: string;
  resolvedIp: string;
  sourceIp: string;
  interfaceName?: string;
  publicIp?: string;
  publicIpService?: string;
  publicIpInterface?: string;
  splitTunnel: boolean;
  path?: ScanPath;
}

export type PortPresetId = 'top100' | 'web' | 'mail' | 'remote' | 'database' | 'all';

export interface ScanRequest {
  target: string;
  ports?: string;
  preset?: PortPresetId;
  timeoutMs?: number;
  concurrency?: number;
  path?: ScanPath;
  /** Yalnızca direct yolda; makinedeki bir IPv4 arayüz adresi olmalı. */
  sourceIp?: string;
}

export interface ScanProgress {
  scanId: string;
  result: PortResult;
  done: number;
  total: number;
}

export interface ScanFinished {
  scanId: string;
  results: PortResult[];
  aborted: boolean;
  durationMs: number;
}

export interface Ipv4Config {
  mode: 'dhcp' | 'static';
  ip?: string;
  /** Maske ("255.255.255.0") ya da önek ("/24"). */
  mask?: string;
  gateway?: string;
  /** Boş dizi: DNS sunucuları DHCP'den alınır. */
  dns: string[];
}

export interface NetProfile {
  name: string;
  config: Ipv4Config;
}

export type ChangePhase = 'applying' | 'awaitingConfirm' | 'confirmed' | 'rollingBack' | 'rolledBack' | 'failed';

export interface ChangeStatus {
  phase: ChangePhase;
  interfaceName: string;
  /** awaitingConfirm durumunda onay için son an (epoch ms). */
  deadline?: number;
  connectivityOk?: boolean;
  error?: string;
}

export interface UpdateInfo {
  version: string;
  /** false: uygulama içinden kurulamaz (macOS), sürüm sayfası açılır. */
  canInstall: boolean;
}

export interface PendingChangeJournal {
  interfaceName: string;
  previous: Ipv4Config;
  next: Ipv4Config;
  startedAt: string;
}

export interface HostsEntry {
  ip: string;
  hostnames: string[];
}

export interface HostsGroup {
  id: string;
  name: string;
  enabled: boolean;
  entries: HostsEntry[];
}

export interface HostsConflict {
  hostname: string;
  ips: string[];
  groups: string[];
}

export interface HostsView {
  path: string;
  /** NetKit bloğu dışındaki satırlar (salt okunur gösterim). */
  outsideLines: string[];
  groups: HostsGroup[];
  conflicts: HostsConflict[];
  backups: { id: string; createdAt: string; size: number }[];
}

export type PrivilegedErrorCode = 'notWhitelisted' | 'invalidParams' | 'cancelled' | 'failed';

export type PrivilegedResult =
  | { ok: true; output?: unknown }
  | { ok: false; code: PrivilegedErrorCode; message: string };

export type ThemePref = 'system' | 'light' | 'dark';
export type LanguagePref = 'system' | 'tr' | 'en';

export interface Settings {
  theme: ThemePref;
  language: LanguagePref;
  publicIpEnabled: boolean;
  publicIpService: string;
  warningAccepted: boolean;
}

/** DNS değiştirici listesindeki kayıt; hazır (builtin) kayıtlar düzenlenemez ve silinemez. */
export interface DnsEntry {
  id: string;
  name: string;
  primary: string;
  secondary?: string;
  builtin?: boolean;
}

export type SmtpSecurity = 'none' | 'starttls' | 'tls';

export interface SmtpRequest {
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  /** Yalnız gönderimde kullanılır; kayda, loga ve hata metnine yazılmaz. */
  password: string;
  /** Boşsa kullanıcı adı kullanılır. */
  from: string;
  to: string;
}

export type SmtpField = 'host' | 'port' | 'from' | 'to';
export type SmtpErrorKind = 'connect' | 'tls' | 'auth' | 'send' | 'timeout';

/** Bir SMTP denemesinin kaydı. Parola alanı bilerek yok. */
export interface SmtpTestRecord {
  id: string;
  time: string;
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  from: string;
  to: string;
  ok: boolean;
  ms: number;
  errorKind?: SmtpErrorKind;
  /** SMTP yanıt kodu (ör. 535). */
  code?: number;
  /** Sunucunun yanıt metni ya da bağlantı hatası. */
  error?: string;
}

export interface SmtpTestResult {
  /** Doluysa deneme yapılmadı; alan → hata anahtarı. */
  errors: Partial<Record<SmtpField, string>>;
  records: SmtpTestRecord[];
}
