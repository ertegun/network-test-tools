// M4 — Bağlantı teşhisi: canlı ping.
import { useEffect, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_PING_TARGETS, pingStats, pingVerdict, type PingSample, type PingVerdict } from '../../../shared/ping';
import type { NetworkSnapshot } from '../../../shared/types';
import { iconCheck, iconClose, iconCopy, iconDownload, iconInfo, iconPlay, iconStop, iconWarning } from '../components/icons';
import { Alert, Button, Card, Field, Icon, IconButton, InfoTip, Input } from '../components/ui';
import { downloadText, errorMessage, formatDateTime, formatNumber, toCsv } from '../lib/format';

const PUBLIC_TARGET = '1.1.1.1';
const CHART_SAMPLES = 120;
// shortcut: hedef başına son 1 saat bellekte tutulur; daha uzun izleme gerekirse örnekler main'de dosyaya yazılmalı.
const MAX_SAMPLES = 3600;
const ALERT_DARK = 'dark:!text-gray-100';
const VERDICT_COLOR: Record<PingVerdict, 'green' | 'amber'> = { ok: 'green', local: 'amber', internet: 'amber', target: 'amber' };

interface Target {
  target: string;
  ip: string;
  running: boolean;
  samples: PingSample[];
}

const round = (n: number) => Math.round(n * 10) / 10;
const ms = (n: number | undefined) => (n === undefined ? '—' : `${formatNumber(round(n))} ms`);

function LatencyChart({ samples, label }: { samples: PingSample[]; label: string }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState<number>();
  const shown = samples.slice(-CHART_SAMPLES);
  const top = Math.max(10, ...shown.map((s) => s.ms ?? 0)) * 1.1;
  // En yeni örnek hep sağ kenarda.
  const x = (i: number) => CHART_SAMPLES - shown.length + i + 0.5;
  const y = (v: number) => 100 - (v / top) * 100;
  // Kayıp paketler çizgiyi böler; h0 tek kalan örneği de nokta olarak gösterir.
  const line = shown.map((s, i) => (s.ms === null ? '' : shown[i - 1]?.ms == null ? `M${x(i)},${y(s.ms)}h0` : `L${x(i)},${y(s.ms)}`)).join('');
  const active = hover === undefined ? undefined : shown[hover];

  const move = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * CHART_SAMPLES) - (CHART_SAMPLES - shown.length);
    setHover(i >= 0 && i < shown.length ? i : undefined);
  };

  return (
    <div>
      <div className="flex h-4 justify-between text-xs tabular-nums text-gray-500 dark:text-gray-400">
        <span>{ms(top)}</span>
        {active && (
          <span className="text-gray-900 dark:text-gray-100">
            {formatDateTime(new Date(active.at).toISOString())} · {active.ms === null ? t('diagnosis.lostPacket') : ms(active.ms)}
          </span>
        )}
      </div>
      <div className="h-28 border-y border-gray-200 dark:border-gray-700" onMouseMove={move} onMouseLeave={() => setHover(undefined)}>
        <svg viewBox={`0 0 ${CHART_SAMPLES} 100`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={label}>
          <line x1="0" x2={CHART_SAMPLES} y1="50" y2="50" vectorEffect="non-scaling-stroke" className="stroke-gray-200 dark:stroke-gray-700" />
          {shown.map((s, i) => s.ms === null && <line key={s.at} x1={x(i)} x2={x(i)} y1="0" y2="100" strokeWidth="2" vectorEffect="non-scaling-stroke" className="stroke-red-500/70" />)}
          {hover !== undefined && active && <line x1={x(hover)} x2={x(hover)} y1="0" y2="100" vectorEffect="non-scaling-stroke" className="stroke-gray-500" />}
          <path d={line} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-[#2a78d6] dark:stroke-[#3987e5]" />
        </svg>
      </div>
      <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>0 ms</span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-0.5 bg-red-500/70" />
          {t('diagnosis.lostPacket')}
        </span>
      </div>
    </div>
  );
}

export default function Diagnosis({ snapshot }: { snapshot?: NetworkSnapshot }) {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const [targets, setTargets] = useState<Target[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(
    () =>
      window.netkit.ping.onSample((s) =>
        setTargets((prev) => prev.map((x) => (x.ip === s.ip ? { ...x, samples: [...x.samples, s].slice(-MAX_SAMPLES) } : x))),
      ),
    [],
  );

  const withGateway = (snapshot?.interfaces ?? []).filter((i) => i.up && i.gateway);
  // İnternete çıkan arayüz; VPN'in ağ geçidi yoksa altındaki fiziksel arayüzünki.
  const gateway = (withGateway.find((i) => i.name === snapshot?.publicIp?.interfaceName) ?? withGateway.find((i) => i.kind !== 'vpn') ?? withGateway[0])?.gateway;

  const start = async (value: string) => {
    setError(undefined);
    setBusy(true);
    try {
      const r = await window.netkit.ping.start(value);
      setTargets((prev) => (prev.some((x) => x.ip === r.ip) ? prev.map((x) => (x.ip === r.ip ? { ...x, running: true } : x)) : [...prev, { ...r, running: true, samples: [] }]));
      return true;
    } catch (err) {
      const code = errorMessage(err);
      setError(t(`diagnosis.errors.${code}`, { defaultValue: code, max: MAX_PING_TARGETS }));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const stop = (ip: string) => {
    void window.netkit.ping.stop(ip);
    setTargets((prev) => prev.map((x) => (x.ip === ip ? { ...x, running: false } : x)));
  };
  const remove = (ip: string) => {
    void window.netkit.ping.stop(ip);
    setTargets((prev) => prev.filter((x) => x.ip !== ip));
  };

  const full = targets.length >= MAX_PING_TARGETS;
  const isWatched = (ip: string) => targets.some((x) => x.ip === ip);
  // Durdurulan hedefin eski örnekleri sonucu etkilemez.
  const live = targets.filter((x) => x.running);
  const verdict = pingVerdict(live.find((x) => x.ip === gateway)?.samples ?? [], live.filter((x) => x.ip !== gateway).map((x) => x.samples));
  const title = (x: Target) => (x.ip === gateway ? `${t('diagnosis.gateway')} (${x.ip})` : x.target === x.ip ? x.ip : `${x.target} (${x.ip})`);

  const summary = () =>
    toCsv([
      [t('diagnosis.target'), 'IP', t('diagnosis.sent'), t('diagnosis.lost'), '%', 'min ms', 'avg ms', 'max ms', 'jitter ms'],
      ...targets.map((x) => {
        const s = pingStats(x.samples);
        return [x.target, x.ip, s.sent, s.lost, round(s.lossPercent), ...[s.min, s.avg, s.max, s.jitter].map((n) => (n === undefined ? '' : round(n)))];
      }),
    ]);
  const samplesCsv = () =>
    toCsv([
      [t('context.time'), t('diagnosis.target'), 'IP', 'ms'],
      ...targets.flatMap((x) => x.samples.map((s) => [new Date(s.at).toISOString(), x.target, x.ip, s.ms ?? t('diagnosis.lostPacket')])),
    ]);

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={t('diagnosis.title')}
        actions={
          targets.length > 0 && (
            <>
              <IconButton icon={iconCopy} label={t('diagnosis.copySummary')} onClick={() => void navigator.clipboard.writeText(summary())} />
              <IconButton icon={iconDownload} label={t('common.exportCsv')} onClick={() => downloadText(`netkit-ping-${Date.now()}.csv`, samplesCsv())} />
            </>
          )
        }
      >
        <p className="mb-3 text-sm text-gray-600 dark:text-gray-400">{t('diagnosis.help')}</p>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim() && !busy && !full) void start(input).then((ok) => ok && setInput(''));
          }}
        >
          <div className="min-w-0 flex-[1_1_16rem]">
            <Input label={t('diagnosis.targetInput')} value={input} onChange={setInput} />
          </div>
          <Button type="submit" disabled={busy || full || !input.trim()}>
            <Icon icon={iconPlay} className="h-4 w-4" /> {t('diagnosis.watch')}
          </Button>
          {gateway && !isWatched(gateway) && (
            <Button variant="outlined" className="dark:border-gray-500 dark:text-gray-100" disabled={busy || full} onClick={() => void start(gateway)}>
              {t('diagnosis.gateway')} ({gateway})
            </Button>
          )}
          {!isWatched(PUBLIC_TARGET) && (
            <Button variant="outlined" className="dark:border-gray-500 dark:text-gray-100" disabled={busy || full} onClick={() => void start(PUBLIC_TARGET)}>
              {t('diagnosis.internet')} ({PUBLIC_TARGET})
            </Button>
          )}
        </form>
        {error && <Alert color="red" className={`mt-3 ${ALERT_DARK}`}>{error}</Alert>}
      </Card>

      {targets.length > 0 && (
        <Alert color={verdict ? VERDICT_COLOR[verdict] : 'blue'} icon={verdict === 'ok' ? iconCheck : verdict ? iconWarning : iconInfo} className={ALERT_DARK}>
          {t(`diagnosis.verdict.${verdict ?? 'waiting'}`)}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {targets.map((x) => {
          const s = pingStats(x.samples);
          const last = x.samples[x.samples.length - 1];
          return (
            <Card
              key={x.ip}
              className="min-w-0"
              title={<span className="break-all">{title(x)}</span>}
              actions={
                <>
                  {x.running ? (
                    <IconButton icon={iconStop} label={t('diagnosis.stop')} onClick={() => stop(x.ip)} />
                  ) : (
                    <IconButton icon={iconPlay} label={t('diagnosis.resume')} onClick={() => void start(x.ip)} disabled={busy} />
                  )}
                  <IconButton icon={iconClose} label={t('diagnosis.remove')} onClick={() => remove(x.ip)} />
                </>
              }
            >
              <LatencyChart samples={x.samples} label={t('diagnosis.chartLabel', { target: title(x) })} />
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Field label={t('diagnosis.last')}>{last?.ms === null ? t('diagnosis.lostPacket') : ms(last?.ms)}</Field>
                <Field label={t('diagnosis.minAvgMax')}>{s.avg === undefined ? '—' : `${[s.min, s.avg, s.max].map((n) => formatNumber(round(n!))).join(' / ')} ms`}</Field>
                <Field label="Jitter" info={<InfoTip icon={iconInfo} text={t('diagnosis.jitterHelp')} />}>
                  {ms(s.jitter)}
                </Field>
                <Field label={t('diagnosis.loss')}>
                  <span className={s.lost > 0 ? 'text-red-600 dark:text-red-400' : ''}>
                    {t('diagnosis.lossValue', { percent: formatNumber(round(s.lossPercent)), lost: s.lost, sent: s.sent })}
                  </span>
                </Field>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
