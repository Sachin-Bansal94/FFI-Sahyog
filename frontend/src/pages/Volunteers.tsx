import { PageHeader, Badge } from '../components/ui';
import { Action, Feed, Row, Panel } from '../components/Operations';
import { title } from '../lib/format';
import * as S from '@sahayog/shared';
const fields = { name: 'text', role: S.ROLES, bloodline: 'checkbox', winter: 'checkbox' };
function payload({ bloodline, winter, ...v }: any) {
  return { ...v, modules: [...(bloodline ? ['BLOODLINE'] : []), ...(winter ? ['WINTER'] : [])] };
}
export default function Volunteers() {
  return (
    <>
      <PageHeader
        title="Members"
        sub="Access, responsibilities and module membership"
        actions={
          <Action
            primary
            label="Invite member"
            path="/users"
            fields={{ email: 'email', ...fields }}
            prepare={payload}
          />
        }
      />
      <Panel path="/users">
        {(d) => (
          <Feed items={d}>
            {(u) => (
              <Row name={u.name} detail={[title(u.role), ...u.modules.map(title)].join(' · ')}>
                <Badge>{title(u.status)}</Badge>
                <Action
                  label="Edit"
                  method="PATCH"
                  path={'/users/' + u.id}
                  fields={fields}
                  initial={{
                    ...u,
                    bloodline: u.modules.includes('BLOODLINE'),
                    winter: u.modules.includes('WINTER'),
                  }}
                  prepare={payload}
                />
                <Action
                  label={u.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                  confirm={'Change account access for ' + u.name + '—'}
                  path={'/users/' + u.id + (u.status === 'ACTIVE' ? '/deactivate' : '/reactivate')}
                />
              </Row>
            )}
          </Feed>
        )}
      </Panel>
    </>
  );
}
