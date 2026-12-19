import { useId, useMemo, useState } from 'react';
import { Badge } from '../../ui';
import { DiagramViewport, FocusRect, FocusTargets } from './DiagramViewport';
import { schemaEdges, schemaTables, tablePositions } from './diagramModel';

const tableWidth = 420, headerHeight = 56, rowHeight = 36;

type SchemaFilter = 'all' | 'competition' | 'matches' | 'people' | 'junction' | 'weak';
type TableSide = 'left' | 'right';
type OuterRoute = {
  lane: 'top' | 'bottom' | 'corridor';
  sourceSide: TableSide;
  targetSide: TableSide;
};

const presetTables: Record<SchemaFilter, string[]> = {
  all: schemaTables.map(table => table.name),
  competition: ['GAME', 'TOURNAMENT', 'REGISTRATION', 'SPONSORSHIP', 'SPONSOR', 'PRIZE'],
  matches: ['MATCHES', 'REFEREE', 'MATCH_TEAM', 'TEAM', 'TOURNAMENT'],
  people: ['TEAM', 'PLAYER', 'PLAYER_STATS', 'MATCHES'],
  junction: ['REGISTRATION', 'SPONSORSHIP', 'MATCH_TEAM', 'PLAYER_STATS'],
  weak: ['PRIZE', 'TOURNAMENT']
};

const presetOrder: SchemaFilter[] = ['all', 'competition', 'matches', 'people', 'junction', 'weak'];

const outerLaneRoutes: Record<string, OuterRoute> = {
  'MATCHES.Referee_ID': { lane: 'top', sourceSide: 'right', targetSide: 'right' },
  'MATCHES.Tournament_ID': { lane: 'corridor', sourceSide: 'left', targetSide: 'left' },
  'REGISTRATION.Team_ID': { lane: 'corridor', sourceSide: 'right', targetSide: 'right' },
  'MATCH_TEAM.Team_ID': { lane: 'bottom', sourceSide: 'left', targetSide: 'right' },
  'PLAYER_STATS.Player_ID': { lane: 'bottom', sourceSide: 'left', targetSide: 'right' },
  'PLAYER_STATS.Match_ID': { lane: 'bottom', sourceSide: 'left', targetSide: 'right' },
  'SPONSORSHIP.Tournament_ID': { lane: 'top', sourceSide: 'left', targetSide: 'right' }
};

const topLaneY = Math.min(...schemaTables.map(table => tablePositions[table.name][1])) - 30;
const bottomLaneY = Math.max(...schemaTables.map(table => (
  tablePositions[table.name][1] + headerHeight + rowHeight * table.columns.length
))) + 30;

function tableRegion(names: string[], key: string): FocusRect {
  const tables = schemaTables.filter(table => names.includes(table.name));
  const points = tables.map(table => {
    const [x, y] = tablePositions[table.name];
    return { x, y, width: tableWidth, height: headerHeight + rowHeight * table.columns.length };
  });
  const left = Math.min(...points.map(point => point.x));
  const top = Math.min(...points.map(point => point.y));
  const right = Math.max(...points.map(point => point.x + point.width));
  const bottom = Math.max(...points.map(point => point.y + point.height));
  return { x: left - 32, y: top - 32, width: right - left + 64, height: bottom - top + 64, key };
}

export function InteractiveSchemaCanvas() {
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [filter, setFilter] = useState<SchemaFilter>('all');
  const [focusMode, setFocusMode] = useState(true);
  const marker = useId().replace(/:/g, '');

  const active = selected ?? hovered;
  const table = schemaTables.find(item => item.name === active);
  const links = schemaEdges.filter(edge => edge.source === active || edge.target === active);
  const neighbors = new Set(links.flatMap(link => [link.source, link.target]));
  const focusRect = useMemo(() => {
    if (selected && focusMode) {
      const connected = schemaEdges
        .filter(edge => edge.source === selected || edge.target === selected)
        .flatMap(edge => [edge.source, edge.target]);
      return tableRegion([...new Set([selected, ...connected])], `table-${selected}`);
    }
    return filter === 'all' ? null : tableRegion(presetTables[filter], `preset-${filter}`);
  }, [selected, focusMode, filter]);
  const focusTargets = useMemo<FocusTargets | undefined>(() => {
    if (selected && focusMode) {
      const edges = schemaEdges.filter(edge => edge.source === selected || edge.target === selected);
      return {
        tables: [...new Set([selected, ...edges.flatMap(edge => [edge.source, edge.target])])],
        connections: edges.map(edge => edge.id)
      };
    }
    if (filter === 'all') return undefined;
    const names = presetTables[filter];
    return {
      tables: names,
      connections: schemaEdges
        .filter(edge => names.includes(edge.source) && names.includes(edge.target))
        .map(edge => edge.id)
    };
  }, [selected, focusMode, filter]);

  const select = (name: string) => {
    setSelected(current => current === name ? null : name);
    setFilter('all');
  };
  const choosePreset = (preset: SchemaFilter) => {
    setSelected(null);
    setFilter(preset);
  };

  return (
    <DiagramViewport
      label="Logical relational schema"
      width={2080}
      height={1200}
      selection={selected}
      focusRect={focusRect}
      focusTargets={focusTargets}
      onPresetKey={key => {
        const preset = presetOrder[key - 1];
        if (preset) choosePreset(preset);
      }}
      toolbar={
        <div className="diagram-focus-group">
          {([
            ['all', 'All'],
            ['competition', 'Competition'],
            ['matches', 'Matches'],
            ['people', 'People'],
            ['junction', 'Junction Tables'],
            ['weak', 'Weak Entity']
          ] as [SchemaFilter, string][]).map(([key, label]) => (
            <button
              key={key}
              className={`diagram-focus-btn ${filter === key && !selected ? 'active' : ''}`}
              aria-pressed={filter === key && !selected}
              onClick={() => choosePreset(key)}
            >
              {label}
            </button>
          ))}
          <button
            className={`diagram-focus-btn ${focusMode ? 'active' : ''}`}
            aria-pressed={focusMode}
            onClick={() => setFocusMode(value => !value)}
          >
            FOCUS: {focusMode ? 'ON' : 'OFF'}
          </button>
        </div>
      }
      inspector={
        <>
          <div className="eyebrow">RELATIONAL SCHEMA / INSPECTOR</div>
          <h3>{table?.name ?? '12-Table Schema'}</h3>
          {table ? (
            <>
              <div className="inspector-badges">
                <Badge tone={table.kind === 'weak' ? 'red' : table.kind === 'junction' ? 'violet' : 'cyan'}>
                  {table.kind.toUpperCase()} TABLE
                </Badge>
                {table.columns.some(column => column.unique) && <Badge tone="mint">UNIQUE</Badge>}
                {(table.checks.length > 0 || table.columns.some(column => column.check)) && <Badge>CHECK</Badge>}
                {table.foreignKeys.some(key => key.onDelete === 'CASCADE') && <Badge tone="red">ON DELETE CASCADE</Badge>}
              </div>
              <h4>Primary key</h4>
              <code>({table.columns.filter(column => column.pk).map(column => column.name).join(', ')})</code>
              <h4>Columns & SQL Server types</h4>
              <ul className="inspector-attributes">
                {table.columns.map(column => (
                  <li key={column.name}>
                    <code>
                      {column.name}
                      <small>{column.type} · {column.nullable ? 'NULL' : 'NOT NULL'}{column.identity ? ' · IDENTITY(1,1)' : ''}</small>
                    </code>
                    <small>{column.pk ? 'PK ' : ''}{table.foreignKeys.some(key => key.column === column.name) ? 'FK' : ''}</small>
                    {column.unique && <Badge tone="mint">UNIQUE</Badge>}
                    {column.check && <span className="column-rule">CHECK ({column.check})</span>}
                    {column.default && <span className="column-rule">DEFAULT {column.default}</span>}
                  </li>
                ))}
              </ul>
              {table.checks.map(check => (
                <p key={check.name}>
                  <strong>{check.name}</strong>
                  <br />
                  <code>CHECK ({check.expression})</code>
                </p>
              ))}
              <h4>Foreign keys ({links.length})</h4>
              {links.map(link => (
                <p key={link.id}>
                  <strong>{link.source}.{link.column}</strong>
                  <br />
                  → {link.target}.{link.key}
                  <br />
                  <Badge tone={link.onDelete === 'CASCADE' ? 'red' : ''}>ON DELETE {link.onDelete}</Badge>
                </p>
              ))}
              {selected && (
                <button className="diagram-clear" onClick={() => setSelected(null)}>
                  CLEAR SELECTION ×
                </button>
              )}
            </>
          ) : (
            <>
              <p>Hover or click any table to highlight its connected FK → PK connectors and inspect exact SQL Server types and constraints.</p>
              <div className="diagram-legend">
                <span><i className="cyan" />Strong entity table (7)</span>
                <span><i className="magenta" />Weak entity table — PRIZE (1)</span>
                <span><i className="violet" />Junction table — M:N (4)</span>
              </div>
              <p>Underlined columns denote <strong>PRIMARY KEY</strong> (including composite PKs in PRIZE and the 4 junction tables).</p>
              <p>All types, CHECK constraints, UNIQUE indexes, and foreign keys match <code>Project_Final_v3.sql</code> exactly.</p>
              <p>PRIZE uses <code>ON DELETE CASCADE</code> to reflect weak-entity ownership under TOURNAMENT.</p>
            </>
          )}
        </>
      }
    >
      <defs>
        {['cyan', 'magenta', 'violet'].map((color, index) => (
          <marker key={color} id={`${marker}-${color}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 Z" fill={['#00F2FE', '#FF007A', '#7F00FF'][index]} />
          </marker>
        ))}
      </defs>
      <text x="70" y="36" className="diagram-board-label">
        PHASE 3 // RELATIONAL SCHEMA · 12 TABLES · 13 FOREIGN KEYS · UNDERLINED = PK
      </text>

      {schemaEdges.map((edge, index) => {
        const source = schemaTables.find(item => item.name === edge.source)!;
        const target = schemaTables.find(item => item.name === edge.target)!;
        const [sx, sy] = tablePositions[source.name];
        const [tx, ty] = tablePositions[target.name];
        const sourceRow = source.columns.findIndex(column => column.name === edge.column);
        const targetRow = target.columns.findIndex(column => column.name === edge.key);
        const leftward = tx < sx || (tx === sx && index % 2 === 0);
        const outerRoute = outerLaneRoutes[`${edge.source}.${edge.column}`];
        const sourceSide = outerRoute?.sourceSide ?? (leftward ? 'left' : 'right');
        const targetSide = outerRoute?.targetSide ?? (leftward ? 'right' : 'left');
        const x1 = sx + (sourceSide === 'left' ? 0 : tableWidth);
        const x2 = tx + (targetSide === 'left' ? 0 : tableWidth);
        const y1 = sy + headerHeight + sourceRow * rowHeight + rowHeight / 2;
        const y2 = ty + headerHeight + targetRow * rowHeight + rowHeight / 2;
        const lane = 25 + (index % 4) * 15;
        const mx = sx === tx ? (leftward ? sx - lane : sx + tableWidth + lane) : (x1 + x2) / 2 + (index % 3 - 1) * 10;
        const routeY = outerRoute?.lane === 'top' ? topLaneY : bottomLaneY;
        const sourceLeadX = x1 + (sourceSide === 'left' ? -24 : 24);
        const targetLeadX = x2 + (targetSide === 'left' ? -24 : 24);
        const d = outerRoute?.lane === 'top' || outerRoute?.lane === 'bottom'
          ? `M ${x1} ${y1} H ${sourceLeadX} V ${routeY} H ${targetLeadX} V ${y2} H ${x2}`
          : outerRoute
            ? `M ${x1} ${y1} H ${sourceLeadX} V ${y2} H ${x2}`
          : `M ${x1} ${y1} H ${mx} V ${y2} H ${x2}`;
        const filterMatch = filter === 'all' ||
          (presetTables[filter].includes(source.name) && presetTables[filter].includes(target.name));
        const connected = active ? links.includes(edge) : filterMatch;
        const outgoing = edge.source === active;
        const color = active ? (outgoing ? '#FF007A' : '#00F2FE') : (edge.onDelete === 'CASCADE' ? '#FF007A' : '#7F00FF');
        return (
          <g
            key={edge.id}
            data-fk={edge.id}
            className={connected ? 'schema-connection is-related' : 'schema-connection is-dimmed'}
          >
            <path
              d={d}
              className="diagram-wire schema-wire"
              stroke={color}
              markerEnd={`url(#${marker}-${active ? (outgoing ? 'magenta' : 'cyan') : (edge.onDelete === 'CASCADE' ? 'magenta' : 'violet')})`}
            />
            {connected && (
              <path d={d} className="diagram-flow is-connected" stroke={active ? color : '#00F2FE'} />
            )}
            <circle cx={x1} cy={y1} r="3.5" fill={color} />
            <title>{edge.source}.{edge.column} → {edge.target}.{edge.key} · ON DELETE {edge.onDelete}</title>
          </g>
        );
      })}

      {schemaTables.map(node => {
        const [x, y] = tablePositions[node.name];
        const color = node.kind === 'weak' ? '#FF007A' : node.kind === 'junction' ? '#7F00FF' : '#00F2FE';
        const connected = active
          ? (neighbors.has(node.name) || active === node.name)
          : presetTables[filter].includes(node.name);
        return (
          <g
            key={node.name}
            transform={`translate(${x} ${y})`}
            data-table={node.name}
            className={`diagram-node schema-table ${connected ? '' : 'is-dimmed'} ${active === node.name ? 'is-selected' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`Inspect ${node.name} table`}
            aria-pressed={selected === node.name}
            onMouseEnter={() => setHovered(node.name)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => select(node.name)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                select(node.name);
              }
            }}
          >
            <rect
              width={tableWidth}
              height={headerHeight + rowHeight * node.columns.length}
              rx="3"
              fill="#111726"
              stroke={active === node.name ? '#00FF87' : color}
              strokeWidth="2"
            />
            <rect width={tableWidth} height={headerHeight} fill={color} fillOpacity=".13" />
            <rect width="4" height={headerHeight} fill={color} />
            <text x="18" y="36" className="schema-title">{node.name}</text>
            <text x={tableWidth - 14} y="35" textAnchor="end" className="schema-kind" fill={color}>
              {node.kind === 'core' ? 'CORE' : node.kind === 'weak' ? 'WEAK' : 'M:N'}
            </text>
            {node.columns.map((column, index) => {
              const fk = node.foreignKeys.some(key => key.column === column.name);
              const rowY = headerHeight + index * rowHeight;
              return (
                <g key={column.name}>
                  <path d={`M 0 ${rowY} H ${tableWidth}`} stroke="#263047" />
                  <text x="14" y={rowY + 25} className="schema-key" fill={column.pk ? '#00FF87' : '#FF007A'}>
                    {column.pk && fk ? 'P/F' : column.pk ? 'PK' : fk ? 'FK' : ''}
                  </text>
                  <text
                    x="62"
                    y={rowY + 25}
                    className="schema-column"
                    textDecoration={column.pk ? 'underline' : undefined}
                  >
                    {column.name}
                    {fk && !column.pk ? ' (FK)' : ''}
                  </text>
                  <text x={tableWidth - 14} y={rowY + 25} textAnchor="end" className="schema-datatype">
                    {column.type}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </DiagramViewport>
  );
}
