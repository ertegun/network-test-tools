// Canlı ping (M4): örnek tipi, istatistikler ve sorunun yerini tahmin etme.

export interface PingSample {
  ip: string;
  /** epoch ms */
  at: number;
  /** null: yanıt gelmedi. */
  ms: number | null;
}

export interface PingStats {
  sent: number;
  lost: number;
  lossPercent: number;
  min?: number;
  avg?: number;
  max?: number;
  /** Art arda gelen iki yanıtın gecikme farklarının ortalaması. */
  jitter?: number;
}

export const MAX_PING_TARGETS = 6;

export function pingStats(samples: readonly PingSample[]): PingStats {
  let lost = 0;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let diffs = 0;
  let pairs = 0;
  let prev: number | null = null;
  for (const { ms } of samples) {
    if (ms === null) lost++;
    else {
      min = Math.min(min, ms);
      max = Math.max(max, ms);
      sum += ms;
      if (prev !== null) {
        diffs += Math.abs(ms - prev);
        pairs++;
      }
    }
    prev = ms;
  }
  const sent = samples.length;
  const received = sent - lost;
  const base = { sent, lost, lossPercent: sent ? (lost / sent) * 100 : 0 };
  if (received === 0) return base;
  return { ...base, min, max, avg: sum / received, jitter: pairs ? diffs / pairs : undefined };
}

export type PingVerdict = 'ok' | 'local' | 'internet' | 'target';

const WINDOW = 30;
const MIN_SAMPLES = 10;
/** Tek kayıp paket rastlantı olabilir. */
const MIN_LOST = 2;

/**
 * Son örneklerdeki kayba göre sorunun yeri; ağ geçidi ve en az bir dış hedef yeterince izlenmemişse undefined.
 * Yalnızca ağ geçidinde görülen kayıp sorun sayılmaz: birçok yönlendirici ping'e bilerek az yanıt verir ya da hiç vermez.
 */
export function pingVerdict(gateway: readonly PingSample[], others: readonly (readonly PingSample[])[]): PingVerdict | undefined {
  const ready = others.filter((s) => s.length >= MIN_SAMPLES);
  if (gateway.length < MIN_SAMPLES || ready.length === 0) return undefined;
  const lossy = (s: readonly PingSample[]) => s.slice(-WINDOW).filter((x) => x.ms === null).length >= MIN_LOST;
  const bad = ready.filter(lossy).length;
  if (bad === 0) return 'ok';
  if (bad < ready.length) return 'target';
  return lossy(gateway) ? 'local' : 'internet';
}
