import { useState } from 'react';

import { PageHeader, Badge, SectionTitle } from '../components/ui';
import { Action, Feed, Row, Panel } from '../components/Operations';
import { title } from '../lib/format';
import * as S from '@sahayog/shared';
export default function Donors() {
  const [group, set] = useState('O+'),
    [cursor, page] = useState('');
  const fields = { availability: S.AVAILABILITY, consent: 'checkbox' };
  return (
    <div className="space-y-5">
      <PageHeader
        title="Donor registry"
        sub="Contact permission and declared availability"
        actions={
          <Action
            primary
            label="Register donor"
            path="/donors"
            fields={{
              name: 'text',
              phone: 'tel',
              bloodGroup: S.BLOOD_GROUPS,
              category: S.DONOR_CATEGORIES,
              locality: 'text',
              ...fields,
            }}
            initial={{ bloodGroup: group }}
          />
        }
      />
      <div className="flex flex-wrap gap-2">
        {S.BLOOD_GROUPS.map((g) => (
          <button
            key={g}
            aria-pressed={g === group}
            className={g === group ? 'btn-blood' : 'btn-ghost'}
            onClick={() => {
              set(g);
              page('');
            }}
          >
            {g}
          </button>
        ))}
      </div>
      <Panel path={'/donors?bloodGroup=' + encodeURIComponent(group) + '&cursor=' + encodeURIComponent(cursor)}>
        {(d) => (
          <>
            <Feed items={d.items} empty={'No donors in ' + group}>
              {(u) => (
                <Row
                  name={u.name}
                  detail={[u.phone, u.locality, title(u.category), u.consent ? 'Consent recorded' : 'No consent']
                    .filter(Boolean)
                    .join(' · ')}
                >
                  <Badge>{title(u.availability)}</Badge>
                  <Action
                    label="Update"
                    path={'/donors/' + u.id}
                    method="PATCH"
                    fields={{ ...fields, optOut: 'checkbox' }}
                    initial={u}
                  />
                  {u.registryStatus === 'CASE_ONLY' && (
                    <Action
                      label="Approve registry"
                      path={'/donors/' + u.id + '/approve-registry'}
                      confirm="Confirm this donor has consented to future contact."
                    />
                  )}
                </Row>
              )}
            </Feed>
            {cursor && (
              <button className="btn-quiet" onClick={() => page('')}>
                First page
              </button>
            )}
            {d.cursor && (
              <button className="btn-ghost" onClick={() => page(d.cursor)}>
                Next page
              </button>
            )}
          </>
        )}
      </Panel>
      <SectionTitle>Identity reviews</SectionTitle>
      <Panel path="/review">
        {(d) => (
          <Feed items={d} empty="No pending reviews">
            {(r) => (
              <Row name={r.name} detail={r.phone}>
                <Badge>{r.status}</Badge>
              </Row>
            )}
          </Feed>
        )}
      </Panel>
    </div>
  );
}
