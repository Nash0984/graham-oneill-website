import { useState } from 'react';
import { benchmarksFor, TIERS, type TierId } from '@/tools/cross-enrollment-pathway-planner/conversion-tiers.ts';
import { Bar, Cite, Filters } from './cross-enrollment-pathway-planner-parts';

export function ConversionLadder() {
  const [tier, setTier] = useState<TierId>('all');
  const rows = benchmarksFor(tier);
  return (
    <div>
      <h2>Conversion Ladder</h2>
      <p>The studies measure different things, over different periods and groups. Read them as a range, not a ranking.</p>
      <Filters<TierId> label="Tiers" options={TIERS} value={tier} onChange={setTier} />
      <ul className="planner-bars" aria-label="Measured results">
        {rows.map((row) => (
          <li key={row.id}>
            <p><strong>{row.name}</strong>: {row.shown}</p>
            <Bar share={row.value} />
          </li>
        ))}
      </ul>
      <div className="planner-table-wrap" role="region" tabIndex={0} aria-label="Benchmark details">
        <table className="tool-table">
          <thead>
            <tr><th scope="col">Program or study</th><th scope="col">Result</th><th scope="col">What was measured</th><th scope="col">Source</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} data-testid={`row-planner-${row.id}`}>
                <th scope="row">{row.name}</th>
                <td>{row.shown}</td>
                <td>{row.detail}</td>
                <td>{row.sources.map((source) => <p key={source}><Cite source={source} /></p>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
