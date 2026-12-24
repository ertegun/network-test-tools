// M4: hedefleri saniyede bir ping'leyen izleme oturumları.

import { lookup } from 'node:dns/promises';
import { isValidHostname, isValidIPv4 } from '../core/validate';
import type { Platform } from '../platform';
import { MAX_PING_TARGETS, type PingSample } from '../shared/ping';

const INTERVAL_MS = 1000;
const TIMEOUT_MS = 1000;

const resolveIPv4 = async (host: string) => (await lookup(host, 4)).address;

export class PingService {
  private readonly running = new Map<string, AbortController>();

  constructor(
    private readonly platform: Pick<Platform, 'pingMs'>,
    private readonly onSample: (s: PingSample) => void,
    private readonly resolve: (host: string) => Promise<string> = resolveIPv4,
  ) {}

  async start(input: unknown): Promise<{ target: string; ip: string }> {
    const target = typeof input === 'string' ? input.trim() : '';
    // Yalnız rakam ve noktadan oluşan geçersiz adres (ör. 1.1.1.999) alan adı sayılmaz.
    if (!isValidIPv4(target) && (!isValidHostname(target) || /^[\d.]+$/.test(target))) throw new Error('invalidTarget');
    const ip = isValidIPv4(target)
      ? target
      : await this.resolve(target).catch(() => {
          throw new Error('unresolved');
        });
    if (this.running.has(ip)) throw new Error('alreadyRunning');
    if (this.running.size >= MAX_PING_TARGETS) throw new Error('tooManyTargets');
    const controller = new AbortController();
    this.running.set(ip, controller);
    try {
      // Sayılmayan ilk ping: komut çalışmıyorsa her paket kayıp görünmesin; ARP gecikmesi de ilk örneğe yansımasın.
      await this.platform.pingMs(ip, TIMEOUT_MS);
    } catch {
      this.running.delete(ip);
      throw new Error('pingUnavailable');
    }
    void this.loop(ip, controller.signal);
    return { target, ip };
  }

  stop(ip: string): void {
    this.running.get(ip)?.abort();
    this.running.delete(ip);
  }

  stopAll(): void {
    for (const ip of [...this.running.keys()]) this.stop(ip);
  }

  private async loop(ip: string, signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const at = Date.now();
      const ms = await this.platform.pingMs(ip, TIMEOUT_MS).catch(() => null);
      if (signal.aborted) return;
      this.onSample({ ip, at, ms });
      await new Promise((r) => setTimeout(r, Math.max(0, INTERVAL_MS - (Date.now() - at))));
    }
  }
}
