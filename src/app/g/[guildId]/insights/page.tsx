import { insightCategories, serverInsights, type Timing } from '@/lib/insights';
import { ServerIcon } from '@/components/layout/ServerIcon';
import { ArrowLeft, ChartColumn } from 'lucide-react';
import { TopBar } from '@/components/layout/TopBar';
import { botProfiles } from '@/lib/bot-profiles';
import { notFound } from 'next/navigation';
import { requireGuild } from '@/lib/guard';
import { length } from '@/lib/duration';
import Link from 'next/link';


export const dynamic = 'force-dynamic';
export const metadata = { title: 'Insights' };

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: null, label: 'All time' },
] as const;

function Time({ value }: { value: Timing }) {
  if (value.median === null || value.average === null) return <span className="muted">No data</span>;
  return (
    <span title={`Average ${length(value.average)} over ${value.count} ${value.count === 1 ? 'ticket' : 'tickets'}`}>
      {length(value.median)}
    </span>
  );
}

export default async function Insights({
  params,
  searchParams,
}: {
  params: Promise<{ guildId: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const { guildId } = await params;
  const { access } = await requireGuild(guildId, `/g/${guildId}/insights`);
  const categories = await insightCategories(access);
  if (!categories) notFound();
  const asked = (await searchParams).days;
  const range = RANGES.find((item) => String(item.days ?? 'all') === asked) ?? RANGES[1];
  const data = await serverInsights(access, categories, range.days);
  const bots = await botProfiles(categories.map((category) => category.bot));
  const severalBots = bots.length > 1;
  const scope = access.admin ? '' : `${[...new Set(categories.map((category) => category.name))].join(', ')}. `;

  return (
    <div className="ticket">
      <TopBar
        Icon={ChartColumn}
        title={<span className="title">Insights</span>}
        back={
          <Link className="icon-button back" href={`/g/${guildId}`} aria-label="Back to the tickets">
            <ArrowLeft size={20} />
          </Link>
        }
      />
      <div className="home insights">
        <header className="home-head">
          <div className="home-icon">
            <ServerIcon guild={access.guild} size={64} />
          </div>
          <div className="home-title">
            <h1>{access.guild.name}</h1>
            <p className="home-note">
              {scope}Tickets {range.days ? `opened in the last ${range.label}` : 'of all time'}. Times are medians.
            </p>
          </div>
          <nav className="ranges" aria-label="Time range">
            {RANGES.map((item) => (
              <Link
                key={item.label}
                href={`/g/${guildId}/insights?days=${item.days ?? 'all'}`}
                aria-current={item === range ? 'page' : undefined}
                className={item === range ? 'range active' : 'range'}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>
        <div className="tiles insight-tiles">
          <div className="tile">
            <span className="tile-value">{data.total}</span>
            <span className="tile-label">Tickets ({data.open} open)</span>
          </div>
          <div className="tile">
            <span className="tile-value">
              <Time value={data.firstResponse} />
            </span>
            <span className="tile-label">First response</span>
          </div>
          <div className="tile">
            <span className="tile-value">
              <Time value={data.claim} />
            </span>
            <span className="tile-label">To claim</span>
          </div>
          <div className="tile">
            <span className="tile-value">
              <Time value={data.close} />
            </span>
            <span className="tile-label">To close</span>
          </div>
        </div>

        <div className="insight-tables">
          <section>
            <h2>Per category</h2>
            {data.categories.length ? (
              <div className="table-wrap">
                <table className="insight-table">
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      {severalBots && <th scope="col">Bot</th>}
                      <th scope="col">Tickets</th>
                      <th scope="col">Open</th>
                      <th scope="col">First response</th>
                      <th scope="col">To close</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.categories.map((row) => (
                      <tr key={row.id ?? 'deleted'}>
                        <th scope="row">{row.name}</th>
                        {severalBots && <td>{bots.find((bot) => bot.id === row.bot)?.name}</td>}
                        <td>{row.total}</td>
                        <td>{row.open}</td>
                        <td>
                          <Time value={row.firstResponse} />
                        </td>
                        <td>
                          <Time value={row.close} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="home-note">No tickets in this time.</p>
            )}
          </section>
          <section>
            <h2>Per staff member</h2>
            {data.staff.length ? (
              <div className="table-wrap">
                <table className="insight-table">
                  <thead>
                    <tr>
                      <th scope="col">Staff</th>
                      <th scope="col">Claimed</th>
                      <th scope="col">Closed</th>
                      <th scope="col" title="On the tickets they claimed">
                        First response
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.staff.map((row) => (
                      <tr key={row.id}>
                        <th scope="row" title={row.id}>
                          {row.name ?? row.id}
                        </th>
                        <td>{row.claimed}</td>
                        <td>{row.closed}</td>
                        <td>
                          <Time value={row.firstResponse} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="home-note">No ticket was claimed or closed in this time.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
