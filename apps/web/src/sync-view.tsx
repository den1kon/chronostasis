import {panelStyle} from './gameplay-styles';
import {useAccountSync} from './sync-context';
import {outcomeRows, queueRows, shortId} from './ui-model';

function Facts({rows}: {rows: [string, string | number][]}) {
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-parchment/70">{label}</dt>
          <dd className="font-semibold break-all">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Read-only view of the sync mechanism: connection, the cached canonical
// snapshot, the ordered outbox and recent per-operation outcomes.
export function SyncView() {
  const {state} = useAccountSync();
  const {snapshot, view, pending, outcomes} = state;
  const queue = queueRows(pending);
  const results = outcomeRows(outcomes);
  const version = snapshot.catalogueVersion;
  return (
    <>
      <section aria-labelledby="sync-connection-heading" className={panelStyle}>
        <h2 id="sync-connection-heading" className="text-2xl font-semibold">
          Connection and activity
        </h2>
        <Facts
          rows={[
            ['Connection', state.online ? 'Online' : 'Offline'],
            ['Activity', state.syncing ? 'Syncing' : 'Idle'],
            [
              'Authorization',
              state.unauthorized ? 'Unauthorized' : 'Authorized',
            ],
            ['Last error', state.error ?? 'None'],
          ]}
        />
      </section>
      <section aria-labelledby="sync-snapshot-heading" className={panelStyle}>
        <h2 id="sync-snapshot-heading" className="text-2xl font-semibold">
          Account snapshot
        </h2>
        <Facts
          rows={[
            ['Revision', snapshot.revision],
            [
              'Catalogue version',
              version.length > 12 ? `${version.slice(0, 12)}…` : version,
            ],
            ['Account ID', shortId(snapshot.user.id)],
            ['Coins on server', snapshot.user.coins],
            ['Coins with queued changes', view.coins],
            ['Chests in catalogue', snapshot.catalogue.chests.length],
            ['Items in catalogue', snapshot.catalogue.items.length],
            ['Owned copies', snapshot.items.length],
            ['Sessions', snapshot.sessions.length],
          ]}
        />
      </section>
      <section aria-labelledby="sync-queue-heading" className={panelStyle}>
        <h2 id="sync-queue-heading" className="text-2xl font-semibold">
          Waiting to sync
        </h2>
        {queue.length > 0 ? (
          <ol aria-label="Queued operations" className="mt-3 space-y-1 text-sm">
            {queue.map(row => (
              <li key={row.operationId + String(row.position)}>
                {`${String(row.position)}. ${row.label} — ${row.detail} (${shortId(row.operationId)})`}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-parchment/75">Nothing is waiting to sync.</p>
        )}
      </section>
      <section aria-labelledby="sync-outcomes-heading" className={panelStyle}>
        <h2 id="sync-outcomes-heading" className="text-2xl font-semibold">
          Server answers
        </h2>
        {results.length > 0 ? (
          <ul aria-label="Recent outcomes" className="mt-3 space-y-1 text-sm">
            {results.map((row, index) => (
              <li key={row.operationId + String(index)}>
                {`${row.label} — ${row.status}${row.code ? ` (${row.code})` : ''}${row.message ? `: ${row.message}` : ''} · Retryable: ${row.retryable ? 'yes' : 'no'}`}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-parchment/75">No outcomes recorded yet.</p>
        )}
      </section>
    </>
  );
}
