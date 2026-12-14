import { useId, useState } from 'react';
import { Badge } from '../../ui';
import { DiagramViewport } from './DiagramViewport';
import { schemaEdges, schemaTables, tablePositions } from './diagramModel';

const tableWidth = 300, headerHeight = 52, rowHeight = 35;
export function InteractiveSchemaCanvas() {
  const [selected, setSelected] = useState<string | null>(null);
  const marker = useId().replace(/:/g, '');
  const table = schemaTables.find(item => item.name === selected);
  const links = schemaEdges.filter(edge => edge.source === selected || edge.target === selected);
  const neighbors = new Set(links.flatMap(link => [link.source, link.target]));
  const select = (name: string) => setSelected(old => old === name ? null : name);
  return <DiagramViewport label="Logical relational schema" width={1770} height={1500} selection={selected} toolbar={<span className="diagram-caption">12 TABLES / 13 FOREIGN KEYS</span>}
    inspector={<><div className="eyebrow">SQL SERVER / TABLE INSPECTOR</div><h3>{table?.name ?? 'Relational network'}</h3>{table ? <>
      <div className="inspector-badges"><Badge tone={table.kind === 'weak' ? 'red' : table.kind === 'junction' ? 'violet' : 'cyan'}>{table.kind.toUpperCase()} TABLE</Badge>{table.columns.some(column => column.unique) && <Badge tone="mint">UNIQUE</Badge>}{(table.checks.length > 0 || table.columns.some(column => column.check)) && <Badge>CHECK</Badge>}{table.foreignKeys.some(key => key.onDelete === 'CASCADE') && <Badge tone="red">ON DELETE CASCADE</Badge>}</div>
      <h4>Primary key</h4><code>({table.columns.filter(column => column.pk).map(column => column.name).join(', ')})</code><h4>Exact columns / final DDL</h4>
      <ul className="inspector-attributes">{table.columns.map(column => <li key={column.name}><code>{column.name}<small>{column.type} · {column.nullable ? 'NULL' : 'NOT NULL'}{column.identity ? ' · IDENTITY(1,1)' : ''}</small></code><small>{column.pk ? 'PK ' : ''}{table.foreignKeys.some(key => key.column === column.name) ? 'FK' : ''}</small>{column.unique && <Badge tone="mint">UNIQUE</Badge>}{column.check && <span className="column-rule">CHECK ({column.check})</span>}{column.default && <span className="column-rule">DEFAULT {column.default}</span>}</li>)}</ul>
      {table.checks.map(check => <p key={check.name}><strong>{check.name}</strong><br/><code>CHECK ({check.expression})</code></p>)}
      <h4>Incoming / outgoing foreign keys</h4>{links.map(link => <p key={link.id}><strong>{link.source}.{link.column}</strong><br/>→ {link.target}.{link.key}<br/><Badge tone={link.onDelete === 'CASCADE' ? 'red' : ''}>ON DELETE {link.onDelete}</Badge></p>)}<button className="diagram-clear" onClick={() => setSelected(null)}>CLEAR SELECTION ×</button>
    </> : <><p>Select a table to trace incoming and outgoing foreign keys. Wires leave FK columns and point directly to referenced PK columns.</p><div className="diagram-legend"><span><i className="cyan"/>Core entity</span><span><i className="violet"/>Junction / associative entity</span><span><i className="magenta"/>Weak entity / outgoing selected FK</span></div><p>Types and constraints are extracted from Project_Final_v3.sql. TEAM reflects the final NVARCHAR columns and UNIQUE Name added with ALTER TABLE.</p><p>PRIZE alone uses ON DELETE CASCADE. Other foreign keys use SQL Server's default NO ACTION.</p><p>PK + FK badges show how weak and junction tables carry owner identities.</p></>}</>}
  >
    <defs>{['cyan', 'magenta', 'violet'].map((color, index) => <marker key={color} id={`${marker}-${color}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 0 L 10 5 L 0 10 Z" fill={['#00F2FE', '#FF007A', '#7F00FF'][index]}/></marker>)}</defs>
    <text x="70" y="35" className="diagram-board-label">02 // LOGICAL MODEL · FK → PK · FINAL REVIEWED DDL</text>
    {schemaEdges.map((edge, index) => {
      const source = schemaTables.find(item => item.name === edge.source)!, target = schemaTables.find(item => item.name === edge.target)!;
      const [sx, sy] = tablePositions[source.name], [tx, ty] = tablePositions[target.name];
      const sourceRow = source.columns.findIndex(column => column.name === edge.column), targetRow = target.columns.findIndex(column => column.name === edge.key);
      const leftward = tx < sx || (tx === sx && index % 2 === 0);
      const x1 = sx + (leftward ? 0 : tableWidth), x2 = tx + (sx === tx ? leftward ? 0 : tableWidth : leftward ? tableWidth : 0);
      const y1 = sy + headerHeight + sourceRow * rowHeight + rowHeight / 2, y2 = ty + headerHeight + targetRow * rowHeight + rowHeight / 2;
      const lane = 25 + (index % 4) * 15;
      const mx = sx === tx ? (leftward ? sx - lane : sx + tableWidth + lane) : (x1 + x2) / 2 + (index % 3 - 1) * 10;
      const d = `M ${x1} ${y1} H ${mx} V ${y2} H ${x2}`;
      const connected = !selected || links.includes(edge), outgoing = edge.source === selected;
      const color = selected ? outgoing ? '#FF007A' : '#00F2FE' : '#7F00FF';
      return <g key={edge.id} data-fk={edge.id} className={connected ? 'schema-connection is-related' : 'schema-connection is-dimmed'}><path d={d} className="diagram-wire schema-wire" stroke={color} markerEnd={`url(#${marker}-${selected ? outgoing ? 'magenta' : 'cyan' : 'violet'})`}/>{connected && <path d={d} className="diagram-flow is-connected" stroke={selected ? color : '#00F2FE'}/>}<circle cx={x1} cy={y1} r="3.5" fill={color}/><title>{edge.source}.{edge.column} → {edge.target}.{edge.key} · ON DELETE {edge.onDelete}</title></g>;
    })}
    {schemaTables.map(node => {
      const [x, y] = tablePositions[node.name], color = node.kind === 'weak' ? '#FF007A' : node.kind === 'junction' ? '#7F00FF' : '#00F2FE';
      const connected = !selected || neighbors.has(node.name) || selected === node.name;
      return <g key={node.name} transform={`translate(${x} ${y})`} data-table={node.name} className={`diagram-node schema-table ${connected ? '' : 'is-dimmed'} ${selected === node.name ? 'is-selected' : ''}`} role="button" tabIndex={0} aria-label={`Inspect ${node.name} table`} aria-pressed={selected === node.name} onClick={() => select(node.name)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); select(node.name); } }}>
        <rect width={tableWidth} height={headerHeight + rowHeight * node.columns.length} fill="#111726" stroke={selected === node.name ? '#00FF87' : color} strokeWidth="2"/>
        <rect width={tableWidth} height={headerHeight} fill={color} fillOpacity=".13"/><rect width="4" height={headerHeight} fill={color}/><text x="17" y="32" className="schema-title">{node.name}</text><text x={tableWidth - 14} y="31" textAnchor="end" className="schema-kind" fill={color}>{node.kind === 'core' ? '[E]' : node.kind === 'weak' ? '[W]' : '[J]'}</text>
        {node.columns.map((column, index) => { const fk = node.foreignKeys.some(key => key.column === column.name); const rowY = headerHeight + index * rowHeight; return <g key={column.name}><path d={`M 0 ${rowY} H ${tableWidth}`} stroke="#263047"/><text x="12" y={rowY + 23} className="schema-key" fill={column.pk ? '#00FF87' : '#FF007A'}>{column.pk && fk ? 'P/F' : column.pk ? 'PK' : fk ? 'FK' : ''}</text><text x="49" y={rowY + 23} className="schema-column">{column.name}</text><text x={tableWidth - 10} y={rowY + 23} textAnchor="end" className="schema-datatype">{column.type}</text></g>; })}
      </g>;
    })}
  </DiagramViewport>;
}
