import { useState } from 'react';
import { Badge } from '../../ui';
import { DiagramViewport } from './DiagramViewport';
import { ConceptEntity, entities, relationships } from './diagramModel';

const entityWidth = 210, entityHeight = 68;
function boundary(entity: ConceptEntity, x: number, y: number) {
  const dx = x - entity.x, dy = y - entity.y;
  const factor = Math.min(entityWidth / 2 / Math.max(.001, Math.abs(dx)), entityHeight / 2 / Math.max(.001, Math.abs(dy)));
  return { x: entity.x + dx * factor, y: entity.y + dy * factor };
}
export function InteractiveErdCanvas() {
  const [selected, setSelected] = useState<string | null>(null);
  const [attributes, setAttributes] = useState(true);
  const entity = entities.find(item => item.name === selected);
  const incident = relationships.filter(item => item.a === selected || item.b === selected);
  const related = new Set(incident.flatMap(item => [item.a, item.b]));
  const select = (name: string) => setSelected(old => old === name ? null : name);
  return <DiagramViewport label="Conceptual Chen ERD" width={1980} height={1660} selection={selected}
    toolbar={<button className="diagram-toggle" aria-pressed={attributes} onClick={() => setAttributes(value => !value)}>{attributes ? 'FULL ERD' : 'ENTITIES & CARDINALITIES ONLY'}</button>}
    inspector={<><div className="eyebrow">CHEN NOTATION / INSPECTOR</div><h3>{entity?.name ?? 'Conceptual network'}</h3>{entity ? <>
      <Badge tone={entity.weak ? 'red' : 'cyan'}>{entity.weak ? 'WEAK ENTITY / DOUBLE BORDER' : 'STRONG ENTITY'}</Badge>
      <h4>{entity.weak ? 'Partial key' : 'Primary key'}</h4><code>{entity.attributes.filter(a => a.pk || a.partial).map(a => a.name).join(', ')}</code>
      <h4>Attributes</h4><ul className="inspector-attributes">{entity.attributes.map(attribute => <li key={attribute.name}><code>{attribute.name}</code><small>{attribute.pk ? 'PK' : attribute.partial ? 'PARTIAL KEY' : attribute.derived ? 'DERIVED' : attribute.children ? attribute.children.join(' + ') : 'SIMPLE'}</small></li>)}</ul>
      <h4>Participation & integrity</h4>{entity.rules.map(rule => <p key={rule}>{rule}</p>)}<h4>Connected relationships</h4>{incident.map(item => <p key={item.name}><strong>{item.name}</strong> · {item.cards.join(':')}<br/>{item.a} → {item.b}{item.attributes && <><br/>Attributes: {item.attributes.join(', ')}</>}</p>)}<button className="diagram-clear" onClick={() => setSelected(null)}>CLEAR SELECTION ×</button>
    </> : <><p>Eight entities. Nine relationship diamonds. Select a rectangle to trace its neighborhood and inspect attributes.</p><div className="diagram-legend"><span><i className="cyan"/>Strong entity</span><span><i className="magenta"/>Weak entity / identifying relationship</span><span><i className="violet"/>Relationship diamond</span><span><i className="lime"/>Selected neighborhood</span></div><p>Underlined oval = primary key. Dashed underline = partial key. Dashed oval = derived attribute. Name branches into First_Name and Last_Name.</p><p>Double connectors mark mandatory participation on the indicated side. Single connectors indicate partial participation.</p><p>Conceptual total participation in Competes_In is a business rule checked by query 26; SQL FKs alone do not guarantee two teams per match.</p></>}</>}
  >
    <text x="90" y="40" className="diagram-board-label">01 // CONCEPTUAL MODEL · 7 STRONG + 1 WEAK · 9 RELATIONSHIPS</text>
    {relationships.map(relationship => {
      const connected = !selected || incident.includes(relationship);
      const color = selected && connected ? '#00FF87' : relationship.identifying ? '#FF007A' : '#7F00FF';
      return <g key={relationship.name} data-relationship={relationship.name} className={`erd-relationship ${connected ? 'is-related' : 'is-dimmed'}`}>
        {[relationship.a, relationship.b].map((name, index) => {
          const node = entities.find(item => item.name === name)!;
          const via = index === 0 && relationship.via;
          const start = boundary(node, via ? via[0] : relationship.x, via ? via[1] : relationship.y);
          const dx = start.x - relationship.x, dy = start.y - relationship.y;
          const diamondFactor = 1 / (Math.abs(dx) / 92 + Math.abs(dy) / 48);
          const end = { x: relationship.x + dx * diamondFactor, y: relationship.y + dy * diamondFactor };
          const d = via ? `M ${start.x} ${start.y} L ${via[0]} ${via[1]} L ${end.x} ${end.y}` : `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
          const total = relationship.total?.includes(name);
          const magnitude = Math.hypot(end.x - start.x, end.y - start.y);
          const normalX = -(end.y - start.y) / magnitude * 3, normalY = (end.x - start.x) / magnitude * 3;
          return <g key={name} data-participation={total ? 'total' : 'partial'}>
            <path d={d} className="diagram-wire" stroke={color}/>
            {total && <path d={d} transform={`translate(${normalX * 2} ${normalY * 2})`} className="diagram-wire" stroke={color}/>}
            {connected && <path d={d} className="diagram-flow is-connected" stroke={selected ? '#00FF87' : '#00F2FE'}/>}
            <g transform={`translate(${start.x + (via ? 35 : (end.x - start.x) * .3)} ${start.y + (via ? -15 : (end.y - start.y) * .3) - 12})`}><rect x="-14" y="-17" width="28" height="27" fill="#080B14"/><text textAnchor="middle" className="cardinality-label" fill={color}>{relationship.cards[index]}</text></g>
          </g>;
        })}
        <g className="relationship-diamond" transform={`translate(${relationship.x} ${relationship.y})`}><path d="M 0 -48 L 92 0 L 0 48 L -92 0 Z" fill="#111726" stroke={color} strokeWidth="2"/>{relationship.identifying && <path d="M 0 -39 L 78 0 L 0 39 L -78 0 Z" fill="none" stroke={color} strokeWidth="2"/>}<text textAnchor="middle" dy="5" className="relationship-label">{relationship.name}</text></g>
        {attributes && relationship.attributes?.map((name, index) => {
          const x = relationship.x + (index - (relationship.attributes!.length - 1) / 2) * 165;
          const y = relationship.y + 100 + (index % 2) * 35;
          return <g key={name} className="relationship-attribute"><path d={`M ${relationship.x} ${relationship.y + 48} L ${x} ${y - 24}`} stroke={color} className="attribute-wire"/><ellipse cx={x} cy={y} rx={name.length > 14 ? 100 : 77} ry="25" fill="#111726" stroke={color}/><text x={x} y={y + 5} textAnchor="middle" className="attribute-label">{name}</text></g>;
        })}
      </g>;
    })}
    {entities.map(node => {
      const connected = !selected || related.has(node.name) || selected === node.name;
      const color = selected === node.name ? '#00FF87' : node.weak ? '#FF007A' : '#00F2FE';
      return <g key={node.name} className={`diagram-node erd-entity ${connected ? '' : 'is-dimmed'} ${selected === node.name ? 'is-selected' : ''}`} data-entity={node.name}>
        {attributes && node.attributes.map((attribute, index) => {
          const topCount = Math.ceil(node.attributes.length / 2), top = index < topCount;
          const rowIndex = top ? index : index - topCount, rowCount = top ? topCount : node.attributes.length - topCount;
          const x = node.x + (rowIndex - (rowCount - 1) / 2) * 155, y = node.y + (top ? -140 : 150);
          return <g key={attribute.name} className="entity-attribute"><path d={`M ${node.x} ${node.y} L ${x} ${y}`} className="attribute-wire" stroke={color}/><ellipse cx={x} cy={y} rx={attribute.name.length > 12 ? 89 : 70} ry="25" fill="#0c1220" stroke={color} strokeDasharray={attribute.derived ? '7 5' : undefined}/><text x={x} y={y + 5} textAnchor="middle" className="attribute-label">{attribute.name}</text>{(attribute.pk || attribute.partial) && <path d={`M ${x - attribute.name.length * 4.1} ${y + 10} h ${attribute.name.length * 8.2}`} stroke={color} strokeDasharray={attribute.partial ? '5 4' : undefined}/>}
            {attribute.children?.map((child, i) => { const cx = x + (i === 0 ? -95 : 95), cy = y - 75; return <g key={child}><path d={`M ${x} ${y - 25} L ${cx} ${cy + 22}`} className="attribute-wire" stroke={color}/><ellipse cx={cx} cy={cy} rx="76" ry="23" fill="#0c1220" stroke={color}/><text x={cx} y={cy + 5} textAnchor="middle" className="attribute-label">{child}</text></g>; })}
          </g>;
        })}
        <g role="button" tabIndex={0} aria-label={`Inspect ${node.name} entity`} aria-pressed={selected === node.name} className="entity-hit" onClick={() => select(node.name)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); select(node.name); } }}>
          <rect x={node.x - entityWidth / 2} y={node.y - entityHeight / 2} width={entityWidth} height={entityHeight} fill="#111726" stroke={color} strokeWidth="2.5"/>{node.weak && <rect x={node.x - entityWidth / 2 + 7} y={node.y - entityHeight / 2 + 7} width={entityWidth - 14} height={entityHeight - 14} fill="none" stroke={color} strokeWidth="2"/>}<text x={node.x} y={node.y + 7} textAnchor="middle" className="entity-label">{node.name}</text>
        </g>
      </g>;
    })}
  </DiagramViewport>;
}
