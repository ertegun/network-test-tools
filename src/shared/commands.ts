// Hızlı komutlar: sık kullanılan ağ komutlarının sabit listesi. Yalnızca buradaki komutlar
// çalıştırılır; renderer yalnızca id gönderir, komut satırı main'de bu listeden alınır.
// Açıklamalar dil dosyalarında `commands.items.<id>` anahtarındadır.

import type { PrivilegedErrorCode } from './types';

export type CommandOs = 'win32' | 'darwin' | 'linux';

export interface QuickCommand {
  id: string;
  os: CommandOs;
  /** Sırayla çalışan komutlar (argv); ilk hatada durulur. */
  steps: readonly (readonly string[])[];
  /** Yönetici yetkisi gerekir: yetkili yardımcıyla çalışır ve denetim günlüğüne yazılır. */
  admin?: boolean;
}

export interface QuickCommandResult {
  code: number;
  output: string;
}

export type QuickRunResult = { ok: true; output: QuickCommandResult } | { ok: false; code: PrivilegedErrorCode; message: string };

const W = 'win32';
const M = 'darwin';
const L = 'linux';

export const QUICK_COMMANDS: readonly QuickCommand[] = [
  { id: 'winFlushDns', os: W, steps: [['ipconfig', '/flushdns']], admin: true },
  { id: 'winIpconfigAll', os: W, steps: [['ipconfig', '/all']] },
  { id: 'winDisplayDns', os: W, steps: [['ipconfig', '/displaydns']] },
  { id: 'winRenew', os: W, steps: [['ipconfig', '/renew']], admin: true },
  { id: 'winRelease', os: W, steps: [['ipconfig', '/release']], admin: true },
  { id: 'winPing', os: W, steps: [['ping', '-n', '4', '8.8.8.8']] },
  { id: 'winTracert', os: W, steps: [['tracert', '-d', '-h', '15', '-w', '500', '8.8.8.8']] },
  { id: 'winNslookup', os: W, steps: [['nslookup', 'google.com']] },
  { id: 'winRoutePrint', os: W, steps: [['route', 'print', '-4']] },
  { id: 'winNetstat', os: W, steps: [['netstat', '-ano']] },
  { id: 'winArp', os: W, steps: [['arp', '-a']] },
  { id: 'winWlan', os: W, steps: [['netsh', 'wlan', 'show', 'interfaces']] },
  { id: 'winWinsockReset', os: W, steps: [['netsh', 'winsock', 'reset']], admin: true },
  { id: 'winIpReset', os: W, steps: [['netsh', 'int', 'ip', 'reset']], admin: true },

  { id: 'macFlushDns', os: M, steps: [['dscacheutil', '-flushcache'], ['killall', '-HUP', 'mDNSResponder']], admin: true },
  { id: 'macIfconfig', os: M, steps: [['ifconfig']] },
  { id: 'macHardwarePorts', os: M, steps: [['networksetup', '-listallhardwareports']] },
  { id: 'macDnsConfig', os: M, steps: [['scutil', '--dns']] },
  { id: 'macPing', os: M, steps: [['ping', '-c', '4', '8.8.8.8']] },
  { id: 'macTraceroute', os: M, steps: [['traceroute', '-n', '-m', '15', '-w', '1', '8.8.8.8']] },
  { id: 'macNslookup', os: M, steps: [['nslookup', 'google.com']] },
  { id: 'macRoutes', os: M, steps: [['netstat', '-rn', '-f', 'inet']] },
  { id: 'macNetstat', os: M, steps: [['netstat', '-an', '-p', 'tcp']] },
  { id: 'macListen', os: M, steps: [['lsof', '-nP', '-iTCP', '-sTCP:LISTEN']] },
  { id: 'macArp', os: M, steps: [['arp', '-a']] },

  { id: 'linuxFlushDns', os: L, steps: [['resolvectl', 'flush-caches']], admin: true },
  { id: 'linuxIpAddr', os: L, steps: [['ip', 'addr']] },
  { id: 'linuxIpRoute', os: L, steps: [['ip', 'route']] },
  { id: 'linuxResolvStatus', os: L, steps: [['resolvectl', 'status']] },
  { id: 'linuxNmcli', os: L, steps: [['nmcli', 'device', 'status']] },
  { id: 'linuxPing', os: L, steps: [['ping', '-c', '4', '8.8.8.8']] },
  { id: 'linuxTracepath', os: L, steps: [['tracepath', '-n', '-m', '15', '8.8.8.8']] },
  { id: 'linuxSs', os: L, steps: [['ss', '-tulpn']] },
  { id: 'linuxNeigh', os: L, steps: [['ip', 'neigh']] },
  { id: 'linuxRestartNm', os: L, steps: [['systemctl', 'restart', 'NetworkManager']], admin: true },
];

/** Ekranda ve kopyalamada gösterilen komut satırı. */
export const commandLine = (c: QuickCommand) => c.steps.map((s) => s.join(' ')).join(' && ');

/** Bilinmeyen id ya da başka işletim sisteminin komutu için undefined. */
export const findQuickCommand = (id: unknown, os: string) => QUICK_COMMANDS.find((c) => c.id === id && c.os === os);
