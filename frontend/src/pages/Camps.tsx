import { useState, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, isCoord } from '../lib/auth';
import { post } from '../lib/api';
import { PageHeader, Card, Badge, SectionTitle, Modal } from '../components/ui';
import { Feed, Row, Panel } from '../components/Operations';
import { CSV_COLUMNS, REQUIRED_CAMP_COLUMNS, DONOR_CATEGORIES, readCampCsv } from '@sahayog/shared';

type Camp = { id: string; name: string; verifiedUnits: number; importedDonors: number };
type Summary = {
  created: number;
  matched: number;
  ambiguous: number;
  donationsRecorded: number;
  donationsAlreadyRecorded: number;
  invalid: { row: number; error: string }[];
};
const template = 'data:text/csv;charset=utf-8,' + encodeURIComponent(CSV_COLUMNS.join(',') + '\r\n');
function Template() {
  return (
    <a className="btn-ghost btn-sm" download="camp-donors.csv" href={template}>
      Download CSV template
    </a>
  );
}

export default function Camps() {
  const { me } = useAuth();
  const coord = isCoord(me, 'BLOODLINE');
  const [target, open] = useState<Camp | null | undefined>();
  const [result, report] = useState('');
  const close = useCallback(() => open(undefined), []);
  return (
    <>
      <PageHeader
        title="Donation camps"
        sub="Historical imports are separate from facilitated units."
        actions={
          coord && (
            <button className="btn-primary" onClick={() => open(null)}>
              Record camp
            </button>
          )
        }
      />
      {coord && (
        <Card>
          <Row
            name={<SectionTitle>Historical CSV</SectionTitle>}
            detail="Upload a CSV or paste synthetic donor records. Review before importing."
          >
            <Template />
          </Row>
          <p className="mt-3 text-sm text-muted">
            Required columns: {REQUIRED_CAMP_COLUMNS.join(', ')}. Other template columns are optional. Any
            order works.
          </p>
        </Card>
      )}
      {result && (
        <p role="status" className="my-4 break-words text-sm font-medium">
          {result}
        </p>
      )}
      <Panel path="/camps">
        {(items) => (
          <Feed items={items}>
            {(c) => (
              <Row name={c.name} detail={[c.date, c.venue, c.importedDonors + ' imported'].join(' · ')}>
                <Badge>
                  {c.verifiedUnits} {c.verifiedUnits === 1 ? 'unit' : 'units'}
                </Badge>
                {coord && (
                  <button className="btn-ghost btn-sm" onClick={() => open(c)}>
                    Preview CSV
                  </button>
                )}
              </Row>
            )}
          </Feed>
        )}
      </Panel>
      {coord && target !== undefined && <CampEditor initial={target} close={close} report={report} />}
    </>
  );
}

function CampEditor({
  initial,
  close,
  report,
}: {
  initial: Camp | null;
  close: () => void;
  report: (s: string) => void;
}) {
  const client = useQueryClient();
  const [camp, setCamp] = useState(initial);
  const [csv, setCsv] = useState('');
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  const [preview, show] = useState<{
    summary: Summary;
    text: string;
    data: ReturnType<typeof readCampCsv>;
  }>();
  const file = useRef<HTMLInputElement>(null);
  const dismiss = useCallback(() => {
    if (!busy) close();
  }, [busy, close]);
  async function load(files: FileList | null) {
    if (!files?.length || busy) return;
    wait(true);
    fail('');
    setCsv('');
    show(undefined);
    try {
      const f = files[0];
      if (files.length !== 1 || !/\.csv$/i.test(f.name)) throw Error('Choose one .csv file.');
      if (f.size > 1500000) throw Error('Choose a CSV up to 1.5 MB.');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer());
      if (!text.trim()) throw Error('The file is empty.');
      setCsv(text);
    } catch (e) {
      fail((e as Error).message);
      if (file.current) file.current.value = '';
    } finally {
      wait(false);
    }
  }
  async function submit(form: HTMLFormElement) {
    wait(true);
    fail('');
    try {
      const data = csv.trim() ? readCampCsv(csv) : undefined;
      if (camp && !data) throw Error('Choose a CSV or paste records first.');
      let current = camp;
      if (!current) {
        const fields = Object.fromEntries(new FormData(form));
        current = await post<Camp>('/camps', { ...fields, verifiedUnits: Number(fields.verifiedUnits) });
        setCamp(current);
        report('Camp saved. ' + current.name);
        void client.invalidateQueries();
        if (!data) {
          close();
          return;
        }
      }
      const path = '/camps/' + current.id + '/import';
      if (preview) {
        const r = await post<Summary>(path + '?dryRun=false', { csv: preview.text });
        report(
          'Imported · ' +
            r.donationsRecorded +
            ' donations · ' +
            r.created +
            ' new donors · ' +
            r.donationsAlreadyRecorded +
            ' duplicates · ' +
            r.ambiguous +
            ' for review · ' +
            current.name,
        );
        void client.invalidateQueries();
        if (r.invalid.length) {
          show(undefined);
          fail(r.invalid.map((i) => 'Row ' + i.row + ' — ' + i.error).join(' '));
          return;
        }
        close();
        return;
      }
      if (!data) return;
      const text = [
        data.header.join(','),
        ...data.rows.slice(1).map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(',')),
      ].join('\n');
      const summary = await post<Summary>(path + '?dryRun=true', { csv: text });
      show({ summary, text, data });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const r = preview?.summary;
  const total = (camp?.importedDonors ?? 0) + (r?.donationsRecorded ?? 0);
  return (
    <Modal open wide title={camp ? 'Preview CSV' : 'Record camp'} onClose={dismiss}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(e.currentTarget);
        }}
      >
        {camp ? (
          <p className="break-words font-semibold">
            {camp.name} · {camp.verifiedUnits} verified units
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ['name', 'Name', 'text'],
              ['venue', 'Venue', 'text'],
              ['date', 'Date', 'date'],
              ['verifiedUnits', 'Verified units', 'number'],
            ].map(([key, label, type]) => (
              <label className="text-sm font-medium" key={key}>
                {label}
                <input
                  required
                  className="input mt-1"
                  name={key}
                  type={type}
                  min={type === 'number' ? 0 : undefined}
                />
              </label>
            ))}
          </div>
        )}
        {!preview ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>Donor CSV {camp ? '' : '(optional)'}</strong>
              <Template />
            </div>
            <label
              className="block rounded-lg border border-dashed border-line p-4 text-sm"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void load(e.dataTransfer.files);
              }}
            >
              Drop one CSV here or choose a file · UTF-8, up to 1.5 MB and 2,000 rows
              <input
                ref={file}
                disabled={busy}
                className="mt-2 block w-full"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void load(e.target.files)}
              />
            </label>
            <label className="block text-sm">
              Or paste CSV with headers
              <textarea
                className="input mt-1 font-mono text-xs"
                name="csv"
                rows={4}
                value={csv}
                disabled={busy}
                placeholder={CSV_COLUMNS.join(',')}
                onChange={(e) => {
                  setCsv(e.target.value);
                  fail('');
                  if (file.current) file.current.value = '';
                }}
              />
            </label>
            <p className="break-words text-sm text-muted">
              Required: {REQUIRED_CAMP_COLUMNS.join(', ')}. Use YYYY-MM-DD for dates and yes/no for consent.
              Missing values default to the camp date, STUDENT and no consent. Categories:{' '}
              {DONOR_CATEGORIES.join(', ')}.
            </p>
            {!camp && csv.trim() && (
              <p className="text-sm">
                The camp will be saved first. Donors are added only after confirmation.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm">
              {preview.data.rows.length - 1} rows · {preview.summary.created} new donors ·{' '}
              {preview.summary.matched} matches · {preview.summary.donationsAlreadyRecorded} duplicates ·{' '}
              {preview.summary.ambiguous} for review
            </p>
            <p className="font-semibold">{preview.summary.donationsRecorded} new donations</p>
            {total !== camp?.verifiedUnits && (
              <p className="text-sm font-medium">
                Check totals — {total} projected donations vs {camp?.verifiedUnits} verified units.
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="text-left">Mapped columns · first 5 rows</caption>
                <thead>
                  <tr>
                    {preview.data.header.map((h) => (
                      <th className="p-2" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.data.rows.slice(1, 6).map((row, i) => (
                    <tr key={i}>
                      {preview.data.header.map((h, j) => (
                        <td className="whitespace-nowrap p-2" key={h}>
                          {h === 'phone' ? '••••' + (row[j] ?? '').slice(-4) : row[j]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.summary.invalid.length > 0 && (
              <div role="alert" className="max-h-40 overflow-auto text-sm">
                {preview.summary.invalid.map((i) => (
                  <p key={i.row}>
                    Row {i.row} — {i.error}
                  </p>
                ))}
              </div>
            )}
            <button
              type="button"
              className="btn-ghost btn-sm"
              disabled={busy}
              onClick={() => {
                show(undefined);
                fail('');
              }}
            >
              Edit CSV
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="break-words text-sm">
            {error}
          </p>
        )}
        <button className="btn-primary w-full" disabled={busy || !!r?.invalid.length}>
          {busy
            ? 'Working…'
            : preview
              ? 'Confirm import'
              : camp
                ? 'Preview CSV'
                : csv.trim()
                  ? 'Save camp and preview'
                  : 'Record camp'}
        </button>
      </form>
    </Modal>
  );
}
