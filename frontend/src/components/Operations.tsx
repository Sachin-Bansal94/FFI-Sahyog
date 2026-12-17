import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get } from '../lib/api';
import { title } from '../lib/format';
import { useAuth } from '../lib/auth';
import { Card, Empty, PageSkeleton, ErrorState, Modal, useToast } from './ui';

type Options = readonly string[] | Record<string, string>;
type Fields = Record<string, Options | string>;
export const choices = (users: any[]): Record<string, string> =>
  Object.fromEntries(users.map((u) => [u.id, u.name]));
function options(values: Options) {
  return (
    Array.isArray(values)
      ? values.map((v) => [v, /^[A-Z]{1,2}[+-]?$/.test(v) ? v : title(v)])
      : Object.entries(values)
  ).map(([v, label]) => (
    <option key={v} value={v}>
      {label}
    </option>
  ));
}
export function Selector({
  label,
  values,
  value,
  change,
}: {
  label: string;
  values: Options;
  value: string;
  change: (s: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select className="input mt-1" value={value} onChange={(e) => change(e.target.value)}>
        {options(values)}
      </select>
    </label>
  );
}
export function Panel({
  path,
  children,
  poll,
}: {
  path: string;
  children: (data: any) => ReactNode;
  poll?: number;
}) {
  const { me } = useAuth();
  const q = useQuery({ queryKey: ['operation', me?.id, path], queryFn: () => get(path), refetchInterval: poll });
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (q.isLoading) return <PageSkeleton />;
  return <>{children(q.data)}</>;
}
export function Feed({
  items,
  children,
  empty = 'No records yet',
}: {
  items: any[];
  children: (item: any, index: number) => ReactNode;
  empty?: string;
}) {
  return items.length ? (
    <Card pad={false}>
      <div className="divide-y divide-line">
        {items.map((item, i) => (
          <div key={item.id ?? item.claimId ?? item.donorId ?? i} className="p-4 sm:p-5">
            {children(item, i)}
          </div>
        ))}
      </div>
    </Card>
  ) : (
    <Empty title={empty} />
  );
}
export function Row({ name, detail, children }: { name: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 break-words">
        <div className="font-semibold">{name}</div>
        <div className="mt-1 text-sm text-muted">{detail}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
export function Action({
  label,
  path,
  method = 'POST',
  fields = {},
  initial = {},
  prepare = (v) => v,
  onDone,
  primary,
  confirm,
}: {
  label: string;
  path: string;
  method?: string;
  fields?: Fields;
  initial?: any;
  prepare?: (v: any) => any;
  onDone?: (r: any) => void;
  primary?: boolean;
  confirm?: string;
}) {
  const [open, set] = useState(false),
    client = useQueryClient(),
    toast = useToast();
  const m = useMutation({
    mutationFn: (v: any) => api(method, path, method === 'DELETE' ? undefined : prepare(v)),
    onSuccess: (r) => {
      set(false);
      toast.ok(label + ' · saved');
      onDone?.(r);
      void client.invalidateQueries();
    },
    onError: (e) => toast.err(e.message),
  });
  const entries = Object.entries(fields);
  return (
    <>
      <button
        type="button"
        className={primary ? 'btn-primary' : 'btn-ghost btn-sm'}
        disabled={m.isPending}
        onClick={() => {
          m.reset();
          if (entries.length || confirm) set(true);
          else m.mutate({});
        }}
      >
        {label}
      </button>
      <Modal open={open} title={label} onClose={() => set(false)}>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              data: any = {};
            for (const [k, t] of entries) {
              const value = fd.get(k);
              if (t === 'checkbox') data[k] = !!value;
              else if (value) data[k] = t === 'number' ? Number(value) : value;
            }
            m.mutate(data);
          }}
        >
          {confirm && <p className="col-span-full text-sm">{confirm}</p>}
          {entries.map(([k, t]) => {
            const name = title(k.replace(/([A-Z])/g, ' $1')).replace(/ Id$/, '');
            const props = { name: k, defaultValue: initial[k], className: 'input mt-1', required: true };
            return (
              <label
                key={k}
                className={
                  'text-sm font-medium ' + (entries.length === 1 || t === 'textarea' ? 'col-span-full' : '')
                }
              >
                {name}
                {typeof t !== 'string' ? (
                  <select {...props} defaultValue={initial[k] ?? ''}>
                    <option value="" disabled>
                      Choose…
                    </option>
                    {options(t)}
                  </select>
                ) : t === 'checkbox' ? (
                  <input
                    name={k}
                    type="checkbox"
                    className="ml-3 size-5 align-middle"
                    defaultChecked={initial[k]}
                  />
                ) : t === 'textarea' ? (
                  <textarea {...props} rows={6} />
                ) : (
                  <input
                    {...props}
                    type={t}
                    min={t === 'number' ? 0 : undefined}
                    placeholder={t === 'tel' ? '+91 00000 00001' : undefined}
                  />
                )}
              </label>
            );
          })}
          {m.error && (
            <p className="col-span-full text-crimson-600" role="alert">
              {m.error.message}
            </p>
          )}
          <button disabled={m.isPending} className="btn-primary col-span-full">
            {m.isPending ? 'Saving…' : label}
          </button>
        </form>
      </Modal>
    </>
  );
}
