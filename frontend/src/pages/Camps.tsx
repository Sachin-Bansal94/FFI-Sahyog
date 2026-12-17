import { useState, useRef } from 'react';

import { useAuth, isCoord } from '../lib/auth';
import { PageHeader, Card, Badge, SectionTitle } from '../components/ui';
import { Action, Feed, Row, Panel } from '../components/Operations';
import { title } from '../lib/format';
import * as S from '@sahayog/shared';
export default function Camps() {
  const [preview, set] = useState<any>();
  const { me } = useAuth(),
    coord = isCoord(me, 'BLOODLINE');
  return (
    <div className="space-y-5">
      <PageHeader
        title="Donation camps"
        sub="Historical imports are separate from facilitated units."
        actions={
          coord && (
            <Action
              primary
              path="/camps"
              label="Record camp"
              fields={{ name: 'text', venue: 'text', date: 'date', verifiedUnits: 'number' }}
            />
          )
        }
      />
      {coord && (
        <Card>
          <SectionTitle>Historical CSV</SectionTitle>
          <p className="break-words text-sm text-muted">
            Paste synthetic records with this header
            <br />
            {S.CSV_COLUMNS.join(',')}
          </p>
        </Card>
      )}
      <Panel path="/camps">
        {(d) => (
          <Feed items={d}>
            {(c) => (
              <>
                <Row name={c.name} detail={c.date + ' · ' + c.venue + ' · ' + c.importedDonors + ' imported'}>
                  <Badge>{c.verifiedUnits} {c.verifiedUnits === 1 ? 'unit' : 'units'}</Badge>
                  {coord && <Import id={c.id} show={set} />}
                </Row>
                {preview?.id === c.id && (
                  <div className="mt-4 rounded-lg bg-sunken p-4 text-sm">
                    <p>
                      {preview.r.dryRun ? 'Preview' : 'Imported'} · {preview.r.rows} rows ·{' '}
                      {preview.r.invalid.length} invalid · {preview.r.ambiguous} ambiguous ·{' '}
                      {preview.r.donationsRecorded} donations
                    </p>
                    {preview.r.dryRun && !preview.r.invalid.length && (
                      <Action
                        label="Confirm import"
                        path={'/camps/' + c.id + '/import?dryRun=false'}
                        prepare={() => ({ csv: preview.csv })}
                        onDone={(r) => set({ id: c.id, r })}
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </Feed>
        )}
      </Panel>
    </div>
  );
}
function Import({ id, show }: any) {
  const csv = useRef('');
  return (
    <Action
      label="Preview CSV"
      path={'/camps/' + id + '/import'}
      fields={{ csv: 'textarea' }}
      prepare={(v) => {
        csv.current = v.csv;
        return v;
      }}
      onDone={(r) => show({ r, id, csv: csv.current })}
    />
  );
}
