import { useState } from 'react';
import { Badge } from '../../ui';
import { DiagramViewport, FocusRect } from './DiagramViewport';
import { ConceptEntity, entities, relationships } from './diagramModel';

const entityWidth = 220, entityHeight = 72;

function boundary(entity: ConceptEntity, x: number, y: number) {
  const dx = x - entity.x, dy = y - entity.y;
  const factor = Math.min(
    entityWidth / 2 / Math.max(0.001, Math.abs(dx)),
    entityHeight / 2 / Math.max(0.001, Math.abs(dy))
  );
  return { x: entity.x + dx * factor, y: entity.y + dy * factor };
}

type FocusMode = 'full' | 'tournaments' | 'matches' | 'teams';

const focusRegions: Record<FocusMode, FocusRect | null> = {
  full: null,
  tournaments: { x: 40, y: 20, width: 2140, height: 610, key: 'erd-tournaments' },
  matches: { x: 400, y: 540, width: 1520, height: 760, key: 'erd-matches' },
  teams: { x: 20, y: 600, width: 1180, height: 920, key: 'erd-teams' }
};

export function InteractiveErdCanvas() {
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [attributes, setAttributes] = useState(true);
  const [focus, setFocus] = useState<FocusMode>('full');

  const active = selected ?? hovered;
  const entity = entities.find(item => item.name === active);
  const incident = relationships.filter(item => item.a === active || item.b === active);
  const related = new Set(incident.flatMap(item => [item.a, item.b]));
  const select = (name: string) => setSelected(old => old === name ? null : name);

  return (
    <DiagramViewport
      label="Conceptual Chen ERD"
      width={2240}
      height={1540}
      selection={selected}
      focusRect={focusRegions[focus]}
      toolbar={
        <div className="diagram-focus-group">
          {([
            ['full', 'Full ERD'],
            ['tournaments', 'Tournaments & Sponsors'],
            ['matches', 'Matches & Officiating'],
            ['teams', 'Teams & Players']
          ] as [FocusMode, string][]).map(([key, label]) => (
            <button
              key={key}
              className={`diagram-focus-btn ${focus === key ? 'active' : ''}`}
              onClick={() => setFocus(key)}
            >
              {label}
            </button>
          ))}
          <button
            className={`diagram-toggle ${attributes ? 'active' : ''}`}
            aria-pressed={attributes}
            onClick={() => setAttributes(value => !value)}
          >
            {attributes ? 'Attrs: ON' : 'Attrs: OFF'}
          </button>
        </div>
      }
      inspector={
        <>
          <div className="eyebrow">CHEN NOTATION / INSPECTOR</div>
          <h3>{entity?.name ?? 'Conceptual ERD'}</h3>
          {entity ? (
            <>
              <Badge tone={entity.weak ? 'red' : 'cyan'}>
                {entity.weak ? 'WEAK ENTITY / DOUBLE RECTANGLE' : 'STRONG ENTITY'}
              </Badge>
              <h4>{entity.weak ? 'Partial key' : 'Primary key'}</h4>
              <code>{entity.attributes.filter(a => a.pk || a.partial).map(a => a.name).join(', ')}</code>
              <h4>Attributes ({entity.attributes.length})</h4>
              <ul className="inspector-attributes">
                {entity.attributes.map(attribute => (
                  <li key={attribute.name}>
                    <code>{attribute.name}</code>
                    <small>
                      {attribute.pk ? 'PK (underlined)' : attribute.partial ? 'PARTIAL KEY (dashed)' : attribute.derived ? 'DERIVED (dashed oval)' : attribute.children ? `COMPOSITE → ${attribute.children.join(' + ')}` : 'SIMPLE'}
                    </small>
                  </li>
                ))}
              </ul>
              <h4>Participation & integrity</h4>
              {entity.rules.map(rule => <p key={rule}>{rule}</p>)}
              <h4>Connected relationships ({incident.length})</h4>
              {incident.map(item => (
                <p key={item.name}>
                  <strong>{item.name}</strong> · {item.cards.join(':')}
                  {item.identifying ? ' (identifying)' : ''}
                  <br />
                  {item.a} — {item.b}
                  {item.total?.length ? <><br />Total: {item.total.join(', ')}</> : null}
                  {item.attributes ? <><br />Attributes: {item.attributes.join(', ')}</> : null}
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
              <p>7 strong entities, 1 weak entity (Prize), and 9 relationships. Hover or click any entity rectangle to inspect its attributes, keys, and cardinalities.</p>
              <div className="diagram-legend">
                <span><i className="cyan" />Strong entity (single rectangle)</span>
                <span><i className="magenta" />Weak entity / identifying diamond (double)</span>
                <span><i className="violet" />Relationship diamond (single)</span>
                <span><i className="lime" />Selected neighborhood</span>
              </div>
              <p>Underlined oval = PK. Dashed underline = partial key. Dashed oval = derived attribute (<code>Age</code>, <code>Duration_Days</code>).</p>
              <p>Double line = total participation. Single line = partial participation.</p>
              <p>Use the Quick-Focus buttons above to zoom into any subsystem, or hide this inspector for maximum canvas width.</p>
            </>
          )}
        </>
      }
    >
      <text x="60" y="38" className="diagram-board-label">
        PHASE 2 // CHEN ERD · 7 STRONG + 1 WEAK ENTITY · 9 RELATIONSHIPS
      </text>

      {relationships.map(relationship => {
        const connected = !active || incident.includes(relationship);
        const color = active && connected ? '#00FF87' : relationship.identifying ? '#FF007A' : '#7F00FF';
        return (
          <g
            key={relationship.name}
            data-relationship={relationship.name}
            className={`erd-relationship ${connected ? 'is-related' : 'is-dimmed'}`}
          >
            {[relationship.a, relationship.b].map((name, index) => {
              const node = entities.find(item => item.name === name)!;
              const via = index === 0 && relationship.via;
              const start = boundary(node, via ? via[0] : relationship.x, via ? via[1] : relationship.y);
              const dx = start.x - relationship.x, dy = start.y - relationship.y;
              const diamondFactor = 1 / (Math.abs(dx) / 100 + Math.abs(dy) / 50);
              const end = { x: relationship.x + dx * diamondFactor, y: relationship.y + dy * diamondFactor };
              const d = via
                ? `M ${start.x} ${start.y} L ${via[0]} ${via[1]} L ${end.x} ${end.y}`
                : `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
              const total = relationship.total?.includes(name);
              const magnitude = Math.max(1, Math.hypot(end.x - start.x, end.y - start.y));
              const normalX = -(end.y - start.y) / magnitude * 3.5;
              const normalY = (end.x - start.x) / magnitude * 3.5;
              const lx = start.x + (via ? 42 : (end.x - start.x) * 0.28);
              const ly = start.y + (via ? -18 : (end.y - start.y) * 0.28) - 10;
              return (
                <g key={`${relationship.name}-${name}`} data-participation={total ? 'total' : 'partial'}>
                  <path d={d} className="diagram-wire" stroke={color} />
                  {total && (
                    <path
                      d={d}
                      transform={`translate(${normalX * 2} ${normalY * 2})`}
                      className="diagram-wire"
                      stroke={color}
                    />
                  )}
                  {connected && (
                    <path d={d} className="diagram-flow is-connected" stroke={active ? '#00FF87' : '#00F2FE'} />
                  )}
                  <g transform={`translate(${lx} ${ly})`}>
                    <rect x="-14" y="-17" width="28" height="26" rx="4" fill="#080B14" stroke="#263047" />
                    <text textAnchor="middle" className="cardinality-label" fill={color}>
                      {relationship.cards[index]}
                    </text>
                  </g>
                </g>
              );
            })}
            <g className="relationship-diamond" transform={`translate(${relationship.x} ${relationship.y})`}>
              <path d="M 0 -50 L 100 0 L 0 50 L -100 0 Z" fill="#111726" stroke={color} strokeWidth="2.2" />
              {relationship.identifying && (
                <path d="M 0 -41 L 84 0 L 0 41 L -84 0 Z" fill="none" stroke={color} strokeWidth="2" />
              )}
              <text textAnchor="middle" dy="5" className="relationship-label">{relationship.name}</text>
            </g>
            {attributes && relationship.attributes?.map((name, index) => {
              const count = relationship.attributes!.length;
              const offset = (index - (count - 1) / 2) * 165;
              const x = relationship.x + offset;
              const y = relationship.y + 106 + (count === 3 && index === 1 ? 30 : 0);
              const rx = Math.max(74, name.length * 5.2 + 16);
              return (
                <g key={name} className="relationship-attribute">
                  <path d={`M ${relationship.x} ${relationship.y + 50} L ${x} ${y - 24}`} stroke={color} className="attribute-wire" />
                  <ellipse cx={x} cy={y} rx={rx} ry="24" fill="#111726" stroke={color} />
                  <text x={x} y={y + 5} textAnchor="middle" className="attribute-label">{name}</text>
                </g>
              );
            })}
          </g>
        );
      })}

      {entities.map(node => {
        const connected = !active || related.has(node.name) || active === node.name;
        const color = active === node.name ? '#00FF87' : node.weak ? '#FF007A' : '#00F2FE';
        const attrPositions = node.attributes.map((attribute, index) => {
          const isTournament = node.name === 'Tournament';
          const isPlayer = node.name === 'Player';
          const isPrize = node.name === 'Prize';
          if (isTournament) {
            const topRow = [
              { dx: -255, dy: -155 }, { dx: -85, dy: -155 }, { dx: 85, dy: -155 }, { dx: 255, dy: -155 },
              { dx: -255, dy: -88 }, { dx: 255, dy: -88 }, { dx: -150, dy: 112 }, { dx: 150, dy: 112 }
            ];
            return { attribute, x: node.x + topRow[index].dx, y: node.y + topRow[index].dy };
          }
          if (isPlayer) {
            const layout = [
              { dx: -120, dy: 120 }, { dx: 65, dy: 120 }, { dx: 245, dy: 120 },
              { dx: 390, dy: 120 }, { dx: 535, dy: 120 }, { dx: 245, dy: 185 }, { dx: -120, dy: 185 }
            ];
            const pos = layout[index] ?? { dx: index * 140, dy: 120 };
            return { attribute, x: node.x + pos.dx, y: node.y + pos.dy };
          }
          if (isPrize) {
            return {
              attribute,
              x: node.x + (index === 0 ? -95 : 95),
              y: node.y + 125
            };
          }
          const topCount = Math.ceil(node.attributes.length / 2);
          const top = index < topCount;
          const rowIndex = top ? index : index - topCount;
          const rowCount = top ? topCount : node.attributes.length - topCount;
          const x = node.x + (rowIndex - (rowCount - 1) / 2) * 165;
          const y = node.y + (top ? -130 : 125);
          return { attribute, x, y };
        });

        return (
          <g
            key={node.name}
            className={`diagram-node erd-entity ${connected ? '' : 'is-dimmed'} ${active === node.name ? 'is-selected' : ''}`}
            data-entity={node.name}
          >
            {attributes && attrPositions.map(({ attribute, x, y }) => {
              const rx = Math.max(66, attribute.name.length * 5.2 + 16);
              return (
                <g key={attribute.name} className="entity-attribute">
                  <path d={`M ${node.x} ${node.y} L ${x} ${y}`} className="attribute-wire" stroke={color} />
                  <ellipse
                    cx={x}
                    cy={y}
                    rx={rx}
                    ry="24"
                    fill="#0c1220"
                    stroke={color}
                    strokeDasharray={attribute.derived ? '7 5' : undefined}
                  />
                  <text x={x} y={y + 5} textAnchor="middle" className="attribute-label">
                    {attribute.name}
                  </text>
                  {(attribute.pk || attribute.partial) && (
                    <path
                      d={`M ${x - attribute.name.length * 4.1} ${y + 10} h ${attribute.name.length * 8.2}`}
                      stroke={color}
                      strokeDasharray={attribute.partial ? '5 4' : undefined}
                    />
                  )}
                  {attribute.children?.map((child, i) => {
                    const cx = x + (i === 0 ? -90 : 90);
                    const cy = y + 72;
                    return (
                      <g key={child}>
                        <path d={`M ${x} ${y + 24} L ${cx} ${cy - 22}`} className="attribute-wire" stroke={color} />
                        <ellipse cx={cx} cy={cy} rx="72" ry="22" fill="#0c1220" stroke={color} />
                        <text x={cx} y={cy + 5} textAnchor="middle" className="attribute-label">{child}</text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
            <g
              role="button"
              tabIndex={0}
              aria-label={`Inspect ${node.name} entity`}
              aria-pressed={selected === node.name}
              className="entity-hit"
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
                x={node.x - entityWidth / 2}
                y={node.y - entityHeight / 2}
                width={entityWidth}
                height={entityHeight}
                rx="3"
                fill="#111726"
                stroke={color}
                strokeWidth="2.5"
              />
              {node.weak && (
                <rect
                  x={node.x - entityWidth / 2 + 7}
                  y={node.y - entityHeight / 2 + 7}
                  width={entityWidth - 14}
                  height={entityHeight - 14}
                  rx="2"
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                />
              )}
              <text x={node.x} y={node.y + 8} textAnchor="middle" className="entity-label">
                {node.name}
              </text>
            </g>
          </g>
        );
      })}
    </DiagramViewport>
  );
}
