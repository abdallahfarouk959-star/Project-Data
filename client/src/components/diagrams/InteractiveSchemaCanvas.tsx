import { useId, useState } from 'react';
import { Badge } from '../../ui';
import { DiagramViewport, FocusRect } from './DiagramViewport';
import { schemaEdges, schemaTables, tablePositions } from './diagramModel';

const tableWidth = 310, headerHeight = 50, rowHeight = 34;

type SchemaFilter = 'all' | 'core' | 'junction';

const filterFocus: Record<SchemaFilter, FocusRect | null> = {
  all: null,
  core: { x: 40, y: 40, width: 1700, height: 1400, key: 'schema-core' },
  junction: { x: 40, y: 40, width: 1320, height: 1380, key: 'schema-junction' }
};

export function InteractiveSchemaCanvas() {
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [filter, setFilter] = useState<SchemaFilter>('all');
  const marker = useId().replace(/:/g, '');

  const active = selected ?? hovered;
  const table = schemaTables.find(item => item.name === active);
  const links = schemaEdges.filter(edge => edge.source === active || edge.target === active);
  const neighbors = new Set(links.flatMap(link => [link.source, link.target]));
  const select = (name: string) => setSelected(old => old === name ? null : name);

  const matchesFilter = (kind: string) => {
    if (filter === 'all') return true;
    if (filter === 'core') return kind === 'core' || kind === 'weak';
    return kind === 'junction';
  };

  return (
    <DiagramViewport
      label="Logical relational schema"
      width={1780}
      height={1460}
      selection={selected}
      focusRect={filterFocus[filter]}
      toolbar={
        <div className="diagram-focus-group">
          {([
            ['all', 'All 12 Tables'],
            ['core', 'Core Entities'],
            ['junction', 'Junction Tables']
          ] as [SchemaFilter, string][]).map(([key, label]) => (
            <button
              key={key}
              className={`diagram-focus-btn ${filter === key ? 'active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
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
          <marker key={color} id={`${marker}-${color}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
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
        const x1 = sx + (leftward ? 0 : tableWidth);
        const x2 = tx + (sx === tx ? (leftward ? 0 : tableWidth) : (leftward ? tableWidth : 0));
        const y1 = sy + headerHeight + sourceRow * rowHeight + rowHeight / 2;
        const y2 = ty + headerHeight + targetRow * rowHeight + rowHeight / 2;
        const lane = 25 + (index % 4) * 15;
        const mx = sx === tx ? (leftward ? sx - lane : sx + tableWidth + lane) : (x1 + x2) / 2 + (index % 3 - 1) * 10;
        const d = `M ${x1} ${y1} H ${mx} V ${y2} H ${x2}`;
        const filterMatch = filter === 'all' || matchesFilter(source.kind) || matchesFilter(target.kind);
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
        const connected = active ? (neighbors.has(node.name) || active === node.name) : matchesFilter(node.kind);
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
            <text x="16" y="31" className="schema-title">{node.name}</text>
            <text x={tableWidth - 12} y="30" textAnchor="end" className="schema-kind" fill={color}>
              {node.kind === 'core' ? 'CORE' : node.kind === 'weak' ? 'WEAK' : 'M:N'}
            </text>
            {node.columns.map((column, index) => {
              const fk = node.foreignKeys.some(key => key.column === column.name);
              const rowY = headerHeight + index * rowHeight;
              return (
                <g key={column.name}>
                  <path d={`M 0 ${rowY} H ${tableWidth}`} stroke="#263047" />
                  <text x="12" y={rowY + 22} className="schema-key" fill={column.pk ? '#00FF87' : '#FF007A'}>
                    {column.pk && fk ? 'P/F' : column.pk ? 'PK' : fk ? 'FK' : ''}
                  </text>
                  <text
                    x="48"
                    y={rowY + 22}
                    className="schema-column"
                    textDecoration={column.pk ? 'underline' : undefined}
                  >
                    {column.name}
                    {fk && !column.pk ? ' (FK)' : ''}
                  </text>
                  <text x={tableWidth - 10} y={rowY + 22} textAnchor="end" className="schema-datatype">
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
