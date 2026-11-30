import {panelStyle} from './gameplay-styles';
import {useAccountSync} from './sync-context';
import {formatTimestamp, sessionRows} from './ui-model';

function Time({iso}: {iso: string | null}) {
  if (!iso) return <>—</>;
  return <time dateTime={iso}>{formatTimestamp(iso)}</time>;
}

// Every focus session the account knows about, including offline work that has
// not reached the server yet.
export function HistoryView() {
  const {state} = useAccountSync();
  const {snapshot, pending, localSession} = state;
  const rows = sessionRows({
    catalogue: snapshot.catalogue,
    sessions: snapshot.sessions,
    pending,
    localSession,
  });
  return (
    <section aria-labelledby="history-heading" className={panelStyle}>
      <h2 id="history-heading" className="text-2xl font-semibold">
        Focus sessions
      </h2>
      {rows.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="sr-only">Focus sessions, newest first</caption>
            <thead>
              <tr className="text-parchment/70">
                {[
                  'Chest',
                  'Origin',
                  'Status',
                  'Planned',
                  'Started',
                  'Ended',
                ].map(heading => (
                  <th
                    key={heading}
                    scope="col"
                    className="pr-3 pb-2 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.key} className="border-t border-outline/40">
                  <td className="py-2 pr-3">{row.chestName}</td>
                  <td className="py-2 pr-3">{row.origin}</td>
                  <td className="py-2 pr-3">{row.status}</td>
                  <td className="py-2 pr-3">{row.durationLabel}</td>
                  <td className="py-2 pr-3">
                    <Time iso={row.startedAt} />
                  </td>
                  <td className="py-2 pr-3">
                    <Time iso={row.endedAt} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 text-parchment/75">No focus sessions yet.</p>
      )}
    </section>
  );
}
