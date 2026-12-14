'use client';

import { useMemo } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RiLineChartLine, RiPieChartLine } from '@remixicon/react';
import type { ComponentType, ReactNode } from 'react';
import { Chip } from '@/components/base/badges/chip';
import type { AccessRequest } from '@/lib/types';

const PRIMARY = 'var(--color-accent-500)';
const APPROVED = 'var(--color-chart-2-active)';
const SLICE_COLORS: Record<string, string> = {
  Aprobadas: 'var(--color-chart-2)',
  'En revisión': PRIMARY,
  Borradores: 'var(--color-chart-neutral)',
  Devueltas: 'var(--color-chart-3)',
  Otras: 'var(--color-chart-5)',
};
const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid var(--color-border-button-default)',
  background: 'var(--color-background-primary-default)',
  color: 'var(--color-text-primary)',
  boxShadow: 'var(--shadow-xs)',
  fontSize: 12,
};
const tick = { fill: 'var(--color-text-tertiary)', fontSize: 11 };

function ChartPanel({
  icon: Icon,
  title,
  description,
  aside,
  children,
}: {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  title: string;
  description: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
            <Icon className="size-5 text-accent-500" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="m-0 text-headline-semibold text-text-primary">{title}</h2>
            <p className="text-body-2-regular text-text-tertiary">{description}</p>
          </div>
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function RequestAnalytics({ requests }: { requests: AccessRequest[] }) {
  const { trend, distribution, approvalRate } = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      return { key: `${date.getFullYear()}-${date.getMonth()}`, label: date.toLocaleDateString('es-PA', { month: 'short' }).replace('.', ''), total: 0, approved: 0 };
    });
    const approvedStatuses = new Set(['APROBADA', 'EN_CONFECCION', 'LISTA_PARA_ENTREGA', 'ENTREGADA']);
    requests.forEach((request) => {
      const created = new Date(request.createdAt);
      const month = months.find((item) => item.key === `${created.getFullYear()}-${created.getMonth()}`);
      if (month) { month.total += 1; if (approvedStatuses.has(request.status)) month.approved += 1; }
    });
    const groups = [
      { name: 'Aprobadas', value: requests.filter((request) => approvedStatuses.has(request.status)).length },
      { name: 'En revisión', value: requests.filter((request) => ['EN_REVISION_DOCUMENTAL', 'DOCUMENTOS_APROBADOS', 'PENDIENTE_APROBACION'].includes(request.status)).length },
      { name: 'Borradores', value: requests.filter((request) => request.status === 'BORRADOR').length },
      { name: 'Devueltas', value: requests.filter((request) => request.status === 'DEVUELTA_PARA_CORRECCION').length },
      { name: 'Otras', value: requests.filter((request) => !approvedStatuses.has(request.status) && !['EN_REVISION_DOCUMENTAL', 'DOCUMENTOS_APROBADOS', 'PENDIENTE_APROBACION', 'BORRADOR', 'DEVUELTA_PARA_CORRECCION'].includes(request.status)).length },
    ].filter((item) => item.value > 0);
    const approved = requests.filter((request) => approvedStatuses.has(request.status)).length;
    return { trend: months, distribution: groups, approvalRate: requests.length ? Math.round((approved / requests.length) * 100) : 0 };
  }, [requests]);

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,.8fr)]">
      <ChartPanel
        icon={RiLineChartLine}
        title="Flujo de solicitudes"
        description="Volumen creado y aprobado durante los últimos seis meses."
        aside={<Chip variant="caption" color="soft" className="shrink-0">6 meses</Chip>}
      >
        <div className="h-64 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ left: -18, right: 8, top: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="requestsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.24} />
                  <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-separator-border)" strokeDasharray="4 4" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={tick} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--color-chart-cursor)' }} />
              <Area type="monotone" dataKey="total" name="Creadas" stroke={PRIMARY} strokeWidth={2.5} fill="url(#requestsGradient)" />
              <Area type="monotone" dataKey="approved" name="Aprobadas" stroke={APPROVED} strokeWidth={2} fill="transparent" strokeDasharray="5 4" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>

      <ChartPanel
        icon={RiPieChartLine}
        title="Estado operativo"
        description="Distribución actual del flujo."
        aside={
          <div className="shrink-0 text-end">
            <p className="text-title-1-medium text-text-primary tabular-nums">{approvalRate}%</p>
            <p className="text-caption-1-medium text-text-tertiary">aprobación</p>
          </div>
        }
      >
        <div className="h-44 min-w-0">
          {distribution.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={distribution} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3} stroke="none">
                  {distribution.map((entry) => (
                    <Cell key={entry.name} fill={SLICE_COLORS[entry.name] ?? 'var(--color-chart-neutral)'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-body-2-regular text-text-tertiary">
              Sin datos todavía
            </div>
          )}
        </div>
        <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-2 p-0">
          {distribution.map((item) => (
            <li key={item.name} className="flex min-w-0 items-center gap-2 text-body-2-regular text-text-secondary">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: SLICE_COLORS[item.name] ?? 'var(--color-chart-neutral)' }}
                aria-hidden
              />
              <span className="truncate">{item.name}</span>
              <span className="ms-auto text-body-2-medium text-text-primary tabular-nums">{item.value}</span>
            </li>
          ))}
        </ul>
      </ChartPanel>
    </div>
  );
}
