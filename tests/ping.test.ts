import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PingService } from '../src/main/ping';
import { MAX_PING_TARGETS, pingStats, pingVerdict, type PingSample } from '../src/shared/ping';

const samples = (...ms: (number | null)[]): PingSample[] => ms.map((m, i) => ({ ip: 'x', at: i, ms: m }));
const good = samples(...Array<number>(20).fill(5));
const bad = samples(...Array<number>(18).fill(5), null, null);

describe('pingStats', () => {
  it('min/ort/maks, kayıp ve jitter; kayıp iki yanlı farkı keser', () => {
    expect(pingStats(samples(10, 14, null, 30, 28))).toEqual({ sent: 5, lost: 1, lossPercent: 20, min: 10, max: 30, avg: 20.5, jitter: 3 });
  });

  it('örnek yoksa ya da hepsi kayıpsa gecikme değeri yok', () => {
    expect(pingStats([])).toEqual({ sent: 0, lost: 0, lossPercent: 0 });
    expect(pingStats(samples(null, null))).toEqual({ sent: 2, lost: 2, lossPercent: 100 });
  });
});

describe('pingVerdict', () => {
  it('kaybın görüldüğü yere göre sonuç', () => {
    expect(pingVerdict(good, [good])).toBe('ok');
    expect(pingVerdict(bad, [bad])).toBe('local');
    expect(pingVerdict(good, [bad, bad])).toBe('internet');
    expect(pingVerdict(good, [bad, good])).toBe('target');
  });

  it('ping yanıtlamayan ağ geçidi tek başına sorun sayılmaz; tek kayıp yok sayılır', () => {
    expect(pingVerdict(samples(...Array<null>(20).fill(null)), [good])).toBe('ok');
    expect(pingVerdict(good, [samples(...Array<number>(19).fill(5), null)])).toBe('ok');
  });

  it('yeterli örnek yoksa sonuç yok; eski kayıplar pencereden çıkar', () => {
    expect(pingVerdict(good, [])).toBeUndefined();
    expect(pingVerdict(good.slice(0, 9), [good])).toBeUndefined();
    expect(pingVerdict(good, [[...bad, ...good, ...good]])).toBe('ok');
  });
});

describe('PingService', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  function setup(pingMs = vi.fn(async (): Promise<number | null> => 5)) {
    const seen: PingSample[] = [];
    const service = new PingService({ pingMs }, (s) => seen.push(s), async (h) => {
      if (h === 'yok.example') throw new Error('ENOTFOUND');
      return '10.0.0.1';
    });
    return { service, seen, pingMs };
  }

  it('saniyede bir örnek üretir, durdurunca biter', async () => {
    const { service, seen } = setup();
    expect(await service.start(' host.example ')).toEqual({ target: 'host.example', ip: '10.0.0.1' });
    await vi.advanceTimersByTimeAsync(2500);
    expect(seen.map((s) => [s.ip, s.ms])).toEqual([['10.0.0.1', 5], ['10.0.0.1', 5], ['10.0.0.1', 5]]);
    service.stop('10.0.0.1');
    await vi.advanceTimersByTimeAsync(5000);
    expect(seen).toHaveLength(3);
  });

  it('durdurulduğunda yoldaki ping sonucu bildirilmez', async () => {
    let finish!: (v: number) => void;
    const pingMs = vi.fn(async (): Promise<number | null> => 5);
    const { service, seen } = setup(pingMs);
    pingMs.mockResolvedValueOnce(5).mockImplementationOnce(() => new Promise((r) => (finish = r)));
    await service.start('1.1.1.1');
    service.stopAll();
    finish(7);
    await vi.advanceTimersByTimeAsync(2000);
    expect(seen).toEqual([]);
  });

  it('geçersiz, çözülemeyen, yinelenen ve fazla hedef reddedilir', async () => {
    const { service, pingMs } = setup();
    for (const t of ['', '-n', '1.1.1.999', 'a b', '::1', 5]) await expect(service.start(t)).rejects.toThrow('invalidTarget');
    await expect(service.start('yok.example')).rejects.toThrow('unresolved');
    expect(pingMs).not.toHaveBeenCalled();
    for (let i = 1; i <= MAX_PING_TARGETS; i++) await service.start(`10.0.1.${i}`);
    await expect(service.start('10.0.1.1')).rejects.toThrow('alreadyRunning');
    await expect(service.start('10.0.2.1')).rejects.toThrow('tooManyTargets');
    service.stopAll();
  });

  it('ping komutu çalışmıyorsa kayıp göstermek yerine hata verir ve hedef serbest kalır', async () => {
    const { service, pingMs } = setup();
    pingMs.mockRejectedValueOnce(new Error('ENOENT'));
    await expect(service.start('1.1.1.1')).rejects.toThrow('pingUnavailable');
    await expect(service.start('1.1.1.1')).resolves.toBeDefined();
    service.stopAll();
  });
});
