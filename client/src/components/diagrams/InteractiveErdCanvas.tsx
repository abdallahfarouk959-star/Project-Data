import { useMemo, useState } from 'react';
import { Badge } from '../../ui';
import { DiagramViewport, FocusRect, FocusTargets } from './DiagramViewport';
import { ConceptEntity, entities, relationships } from './diagramModel';

const entityWidth = 260, entityHeight = 90;

function boundary(entity: ConceptEntity, x: number, y: number) {
  const dx = x - entity.x, dy = y - entity.y;
  const factor = Math.min(
    entityWidth / 2 / Math.max(0.001, Math.abs(dx)),
    entityHeight / 2 / Math.max(0.001, Math.abs(dy))
  );
  return { x: entity.x + dx * factor, y: entity.y + dy * factor };
}

type Point = { x: number; y: number };
type Box = { left: number; top: number; right: number; bottom: number };
type OvalPosition = Point & { rx: number; ry: number };
type AttributePosition = OvalPosition & { children: Record<string, OvalPosition> };
type OvalCandidate = {
  id: string;
  name: string;
  direction: Point;
  position: OvalPosition;
  entity?: string;
  relationship?: string;
  attribute?: string;
  child?: string;
};

const ovalRadius = (name: string) => Math.max(52, name.length * 4.9 + 18);
const collisionGap = 12;
const collisionStep = 20;
const minimumAngleSpacing = 14;

const entityAttributeAngles: Record<string, number[]> = {
  Game: [190, 215, 240, 265],
  Tournament: [200, 220, 240, 260, 280, 315, 295, 335],
  Sponsor: [278, 305, 332, 359],
  Team: [135, 150, 165, 180],
  Matches: [35, 72, 108, 145],
  Referee: [278, 305, 332, 359],
  Player: [96, 110, 124, 138, 152, 166, 180],
  Prize: [55, 125]
};

const relationshipAttributeSide: Record<string, 1 | -1> = {
  Sponsorship: 1,
  Registration: -1,
  Match_Team: 1,
  Player_Stats: 1
};

function boxForOval(position: OvalPosition): Box {
  return {
    left: position.x - position.rx,
    top: position.y - position.ry,
    right: position.x + position.rx,
    bottom: position.y + position.ry
  };
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right + collisionGap &&
    a.right > b.left - collisionGap &&
    a.top < b.bottom + collisionGap &&
    a.bottom > b.top - collisionGap;
}

function createErdLayout() {
  const fixed = [
    ...entities.map(entity => ({
      name: `entity:${entity.name}`,
      box: {
        left: entity.x - entityWidth / 2,
        top: entity.y - entityHeight / 2,
        right: entity.x + entityWidth / 2,
        bottom: entity.y + entityHeight / 2
      }
    })),
    ...relationships.map(relationship => ({
      name: `diamond:${relationship.name}`,
      box: {
        left: relationship.x - 136,
        top: relationship.y - 62,
        right: relationship.x + 136,
        bottom: relationship.y + 62
      }
    })),
    ...relationships.flatMap(relationship =>
      [relationship.a, relationship.b].map(name => {
        const node = entities.find(entity => entity.name === name)!;
        const start = boundary(node, relationship.x, relationship.y);
        const dx = start.x - relationship.x, dy = start.y - relationship.y;
        const diamondFactor = 1 / (Math.abs(dx) / 100 + Math.abs(dy) / 50);
        const end = { x: relationship.x + dx * diamondFactor, y: relationship.y + dy * diamondFactor };
        const x = start.x + (end.x - start.x) * 0.28;
        const y = start.y + (end.y - start.y) * 0.28 - 10;
        return {
          name: `cardinality:${relationship.name}:${name}`,
          box: { left: x - 22, top: y - 20, right: x + 22, bottom: y + 20 }
        };
      })
    )
  ];
  const unresolved: string[] = [];

  for (let i = 0; i < fixed.length; i++) {
    for (let j = i + 1; j < fixed.length; j++) {
      if (overlaps(fixed[i].box, fixed[j].box)) {
        unresolved.push(`${fixed[i].name} overlaps ${fixed[j].name}`);
      }
    }
  }

  const candidates: OvalCandidate[] = [];
  const entityAttributeLayout = new Map<string, Map<string, AttributePosition>>();
  const relationshipAttributeLayout = new Map<string, Map<string, OvalPosition>>();

  entities.forEach(entity => {
    const angles = entityAttributeAngles[entity.name];
    if (!angles || angles.length !== entity.attributes.length) {
      unresolved.push(`Missing directional layout for ${entity.name}`);
      return;
    }
    const orderedAngles = [...angles].sort((a, b) => a - b);
    if (orderedAngles.some((angle, index) =>
      index > 0 && angle - orderedAngles[index - 1] < minimumAngleSpacing
    )) {
      unresolved.push(`Directional attributes are too tightly spaced for ${entity.name}`);
    }
    const entityLayout = new Map<string, AttributePosition>();
    entityAttributeLayout.set(entity.name, entityLayout);

    entity.attributes.forEach((attribute, index) => {
      const radians = angles[index] * Math.PI / 180;
      const direction = { x: Math.cos(radians), y: Math.sin(radians) };
      const position = {
        x: entity.x + direction.x * 170,
        y: entity.y + direction.y * 170,
        rx: ovalRadius(attribute.name),
        ry: 34
      };
      entityLayout.set(attribute.name, { ...position, children: {} });
      candidates.push({
        id: `entity:${entity.name}:${attribute.name}`,
        name: attribute.name,
        direction,
        position,
        entity: entity.name,
        attribute: attribute.name
      });

      attribute.children?.forEach((child, childIndex) => {
        const childPosition = {
          x: position.x - 210,
          y: position.y + (childIndex === 0 ? -54 : 54),
          rx: ovalRadius(child),
          ry: 32
        };
        entityLayout.get(attribute.name)!.children[child] = childPosition;
        candidates.push({
          id: `entity:${entity.name}:${attribute.name}:${child}`,
          name: child,
          direction: { x: -1, y: 0 },
          position: childPosition,
          entity: entity.name,
          attribute: attribute.name,
          child
        });
      });
    });
  });

  relationships.forEach(relationship => {
    if (!relationship.attributes?.length) return;
    const side = relationshipAttributeSide[relationship.name] ?? 1;
    const gap = 24;
    const widths = relationship.attributes.map(name => ovalRadius(name) * 2);
    const totalWidth = widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1);
    let left = relationship.x - totalWidth / 2;
    const relationLayout = new Map<string, OvalPosition>();
    relationshipAttributeLayout.set(relationship.name, relationLayout);

    relationship.attributes.forEach((name, index) => {
      const rx = ovalRadius(name);
      const position = {
        x: left + rx,
        y: relationship.y + side * (62 + 60 + 34),
        rx,
        ry: 34
      };
      left += widths[index] + gap;
      relationLayout.set(name, position);
      candidates.push({
        id: `relationship:${relationship.name}:${name}`,
        name,
        direction: { x: 0, y: side },
        position,
        relationship: relationship.name,
        attribute: name
      });
    });
  });

  const placed: OvalCandidate[] = [];
  for (const candidate of candidates) {
    let attempts = 0;
    while (
      attempts < 120 &&
      (
        fixed.some(item => overlaps(boxForOval(candidate.position), item.box)) ||
        placed.some(item => overlaps(boxForOval(candidate.position), boxForOval(item.position)))
      )
    ) {
      candidate.position.x += candidate.direction.x * collisionStep;
      candidate.position.y += candidate.direction.y * collisionStep;
      attempts++;
    }
    if (
      fixed.some(item => overlaps(boxForOval(candidate.position), item.box)) ||
      placed.some(item => overlaps(boxForOval(candidate.position), boxForOval(item.position)))
    ) {
      unresolved.push(`Could not place oval "${candidate.id}" without overlap`);
    }
    placed.push(candidate);
  }

  for (const candidate of placed) {
    if (candidate.entity && candidate.attribute) {
      const position = entityAttributeLayout.get(candidate.entity)?.get(candidate.attribute);
      if (position) {
        if (candidate.child) position.children[candidate.child] = candidate.position;
        else Object.assign(position, candidate.position);
      }
    } else if (candidate.relationship && candidate.attribute) {
      relationshipAttributeLayout.get(candidate.relationship)?.set(candidate.attribute, candidate.position);
    }
  }

  if (unresolved.length) {
    console.warn('Chen ERD layout collisions:', unresolved);
  }

  return { entityAttributeLayout, relationshipAttributeLayout, unresolved };
}

const erdLayout = createErdLayout();

type ErdPreset = 'all' | 'tournaments' | 'matches' | 'people' | 'prize';

const presetEntities: Record<ErdPreset, string[]> = {
  all: entities.map(entity => entity.name),
  tournaments: ['Game', 'Tournament', 'Sponsor', 'Prize'],
  matches: ['Tournament', 'Matches', 'Referee', 'Team'],
  people: ['Team', 'Player', 'Matches'],
  prize: ['Tournament', 'Prize']
};

const presetOrder: ErdPreset[] = ['all', 'tournaments', 'matches', 'people', 'prize'];

function entityRegion(names: string[], key: string): FocusRect {
  const selected = entities.filter(entity => names.includes(entity.name));
  const bounds: Box[] = selected.map(entity => ({
    left: entity.x - entityWidth / 2,
    top: entity.y - entityHeight / 2,
    right: entity.x + entityWidth / 2,
    bottom: entity.y + entityHeight / 2
  }));
  selected.forEach(entity => {
    const layout = erdLayout.entityAttributeLayout.get(entity.name);
    layout?.forEach(attribute => {
      bounds.push(boxForOval(attribute));
      Object.values(attribute.children).forEach(child => bounds.push(boxForOval(child)));
    });
  });
  const relevant = relationships.filter(
    relationship => names.includes(relationship.a) && names.includes(relationship.b)
  );
  relevant.forEach(relationship => {
    bounds.push({ left: relationship.x - 136, top: relationship.y - 62, right: relationship.x + 136, bottom: relationship.y + 62 });
    erdLayout.relationshipAttributeLayout.get(relationship.name)?.forEach(position => {
      bounds.push(boxForOval(position));
    });
  });
  const left = Math.min(...bounds.map(bound => bound.left));
  const top = Math.min(...bounds.map(bound => bound.top));
  const right = Math.max(...bounds.map(bound => bound.right));
  const bottom = Math.max(...bounds.map(bound => bound.bottom));
  return { x: left - 36, y: top - 36, width: right - left + 72, height: bottom - top + 72, key };
}

export function InteractiveErdCanvas() {
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [attributes, setAttributes] = useState(true);
  const [preset, setPreset] = useState<ErdPreset>('all');
  const [focusMode, setFocusMode] = useState(true);

  const active = selected ?? hovered;
  const entity = entities.find(item => item.name === active);
  const incident = relationships.filter(item => item.a === active || item.b === active);
  const related = new Set(incident.flatMap(item => [item.a, item.b]));
  const presetRelationships = new Set(relationships
    .filter(item => presetEntities[preset].includes(item.a) && presetEntities[preset].includes(item.b))
    .map(item => item.name));
  const focusRect = useMemo(() => {
    if (selected && focusMode) {
      const connected = relationships
        .filter(relationship => relationship.a === selected || relationship.b === selected)
        .flatMap(relationship => [relationship.a, relationship.b]);
      return entityRegion([...new Set([selected, ...connected])], `entity-${selected}`);
    }
    return preset === 'all' ? null : entityRegion(presetEntities[preset], `preset-${preset}`);
  }, [selected, focusMode, preset]);
  const focusTargets = useMemo<FocusTargets | undefined>(() => {
    if (selected && focusMode) {
      const links = relationships.filter(
        relationship => relationship.a === selected || relationship.b === selected
      );
      return {
        entities: [...new Set([selected, ...links.flatMap(link => [link.a, link.b])])],
        relationships: links.map(link => link.name)
      };
    }
    if (preset === 'all') return undefined;
    const names = presetEntities[preset];
    return {
      entities: names,
      relationships: relationships
        .filter(link => names.includes(link.a) && names.includes(link.b))
        .map(link => link.name)
    };
  }, [selected, focusMode, preset]);

  const select = (name: string) => {
    setSelected(current => current === name ? null : name);
    setPreset('all');
  };
  const choosePreset = (next: ErdPreset) => {
    setSelected(null);
    setPreset(next);
  };

  const relationshipDrawings = relationships.map(relationship => {
    const connected = active
      ? incident.includes(relationship)
      : presetRelationships.has(relationship.name);
    const color = active && connected ? '#00FF87' : relationship.identifying ? '#FF007A' : '#7F00FF';
    const endpoints = [relationship.a, relationship.b].map((name, index) => {
      const node = entities.find(item => item.name === name)!;
      const start = boundary(node, relationship.x, relationship.y);
      const dx = start.x - relationship.x, dy = start.y - relationship.y;
      const diamondFactor = 1 / (Math.abs(dx) / 100 + Math.abs(dy) / 50);
      const end = { x: relationship.x + dx * diamondFactor, y: relationship.y + dy * diamondFactor };
      const magnitude = Math.max(1, Math.hypot(end.x - start.x, end.y - start.y));
      return {
        name,
        index,
        d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
        total: relationship.total?.includes(name) ?? false,
        normalX: -(end.y - start.y) / magnitude * 3.5,
        normalY: (end.x - start.x) / magnitude * 3.5,
        labelX: start.x + (end.x - start.x) * 0.28,
        labelY: start.y + (end.y - start.y) * 0.28 - 10
      };
    });
    const attributes = (relationship.attributes ?? []).map(name => ({
      name,
      position: erdLayout.relationshipAttributeLayout.get(relationship.name)!.get(name)!
    }));
    return { relationship, connected, color, endpoints, attributes };
  });
  const entityDrawings = entities.map(node => {
    const connected = active
      ? related.has(node.name) || active === node.name
      : presetEntities[preset].includes(node.name);
    const color = active === node.name ? '#00FF87' : node.weak ? '#FF007A' : '#00F2FE';
    const attributes = node.attributes.map(attribute => ({
      attribute,
      position: erdLayout.entityAttributeLayout.get(node.name)!.get(attribute.name)!
    }));
    return { node, connected, color, attributes };
  });

  return (
    <DiagramViewport
      label="Conceptual Chen ERD"
      width={3400}
      height={2100}
      selection={selected}
      focusRect={focusRect}
      focusTargets={focusTargets}
      onPresetKey={key => {
        const next = presetOrder[key - 1];
        if (next) choosePreset(next);
      }}
      toolbar={
        <div className="diagram-focus-group">
          {([
            ['all', 'All'],
            ['tournaments', 'Tournament Core'],
            ['matches', 'Match Flow'],
            ['people', 'Players & Teams'],
            ['prize', 'Prize (Weak Entity)']
          ] as [ErdPreset, string][]).map(([key, label]) => (
            <button
              key={key}
              className={`diagram-focus-btn ${preset === key && !selected ? 'active' : ''}`}
              aria-pressed={preset === key && !selected}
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
      <g className="erd-connectors">
        {relationshipDrawings.map(({ relationship, connected, color, endpoints, attributes: relationAttributes }) => (
          <g
            key={relationship.name}
            data-relationship={relationship.name}
            className={`erd-relationship ${connected ? 'is-related' : 'is-dimmed'}`}
          >
            {endpoints.map(endpoint => (
              <g key={endpoint.name} data-participation={endpoint.total ? 'total' : 'partial'}>
                <path d={endpoint.d} className="diagram-wire" stroke={color} />
                {endpoint.total && (
                  <path
                    d={endpoint.d}
                    transform={`translate(${endpoint.normalX * 2} ${endpoint.normalY * 2})`}
                    className="diagram-wire"
                    stroke={color}
                  />
                )}
                {connected && (
                  <path d={endpoint.d} className="diagram-flow is-connected" stroke={active ? '#00FF87' : '#00F2FE'} />
                )}
              </g>
            ))}
            {attributes && relationAttributes.map(({ name, position }) => {
              const side = relationshipAttributeSide[relationship.name] ?? 1;
              return (
                <path
                  key={name}
                  d={`M ${relationship.x} ${relationship.y + side * 62} L ${position.x} ${position.y - side * position.ry}`}
                  stroke={color}
                  className="attribute-wire"
                />
              );
            })}
          </g>
        ))}
        {entityDrawings.map(({ node, connected, color, attributes: nodeAttributes }) => (
          <g
            key={node.name}
            data-entity={node.name}
            className={`diagram-node erd-entity ${connected ? '' : 'is-dimmed'} ${active === node.name ? 'is-selected' : ''}`}
          >
            {attributes && nodeAttributes.map(({ attribute, position }) => (
              <g key={attribute.name} className="entity-attribute" data-attribute={attribute.name}>
                <path d={`M ${node.x} ${node.y} L ${position.x} ${position.y}`} className="attribute-wire" stroke={color} />
                {attribute.children?.map(child => {
                  const childPosition = position.children[child];
                  return (
                    <path
                      key={child}
                      d={`M ${position.x} ${position.y + position.ry} L ${childPosition.x} ${childPosition.y - childPosition.ry}`}
                      className="attribute-wire"
                      stroke={color}
                    />
                  );
                })}
              </g>
            ))}
          </g>
        ))}
      </g>

      <g className="erd-symbols">
        {relationshipDrawings.map(({ relationship, connected, color, endpoints, attributes: relationAttributes }) => (
          <g
            key={relationship.name}
            data-relationship={relationship.name}
            className={`erd-relationship ${connected ? 'is-related' : 'is-dimmed'}`}
          >
            {endpoints.map(endpoint => (
              <g key={endpoint.name} data-participation={endpoint.total ? 'total' : 'partial'}>
                <g transform={`translate(${endpoint.labelX} ${endpoint.labelY})`}>
                  <rect x="-22" y="-20" width="44" height="40" rx="20" fill="#080B14" stroke={color} strokeWidth="2" />
                  <text textAnchor="middle" dominantBaseline="central" className="cardinality-label" fill={color}>
                    {relationship.cards[endpoint.index]}
                  </text>
                </g>
              </g>
            ))}
            <g className="relationship-diamond" transform={`translate(${relationship.x} ${relationship.y})`}>
              <path d="M 0 -62 L 136 0 L 0 62 L -136 0 Z" fill="#111726" stroke={color} strokeWidth="3" />
              {relationship.identifying && (
                <path d="M 0 -51 L 116 0 L 0 51 L -116 0 Z" fill="none" stroke={color} strokeWidth="2.5" />
              )}
              <text textAnchor="middle" dominantBaseline="central" className="relationship-label">{relationship.name}</text>
            </g>
            {attributes && relationAttributes.map(({ name, position }) => (
              <g key={name} className="relationship-attribute" data-attribute={name}>
                <ellipse cx={position.x} cy={position.y} rx={position.rx} ry={position.ry} fill="#111726" stroke={color} />
                <text x={position.x} y={position.y + 6} textAnchor="middle" className="attribute-label">{name}</text>
              </g>
            ))}
          </g>
        ))}
        {entityDrawings.map(({ node, connected, color, attributes: nodeAttributes }) => (
          <g
            key={node.name}
            data-entity={node.name}
            className={`diagram-node erd-entity ${connected ? '' : 'is-dimmed'} ${active === node.name ? 'is-selected' : ''}`}
          >
            {attributes && nodeAttributes.map(({ attribute, position }) => (
              <g key={attribute.name} className="entity-attribute" data-attribute={attribute.name}>
                <ellipse
                  cx={position.x}
                  cy={position.y}
                  rx={position.rx}
                  ry={position.ry}
                  fill="#0c1220"
                  stroke={color}
                  strokeDasharray={attribute.derived ? '7 5' : undefined}
                />
                <text x={position.x} y={position.y + 6} textAnchor="middle" className="attribute-label">
                  {attribute.name}
                </text>
                {(attribute.pk || attribute.partial) && (
                  <path
                    d={`M ${position.x - attribute.name.length * 4.8} ${position.y + 12} h ${attribute.name.length * 9.6}`}
                    stroke={color}
                    strokeDasharray={attribute.partial ? '5 4' : undefined}
                  />
                )}
                {attribute.children?.map(child => {
                  const childPosition = position.children[child];
                  return (
                    <g key={child} data-composite-child={child}>
                      <ellipse
                        cx={childPosition.x}
                        cy={childPosition.y}
                        rx={childPosition.rx}
                        ry={childPosition.ry}
                        fill="#0c1220"
                        stroke={color}
                      />
                      <text x={childPosition.x} y={childPosition.y + 6} textAnchor="middle" className="attribute-label">
                        {child}
                      </text>
                    </g>
                  );
                })}
              </g>
            ))}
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
                strokeWidth="3"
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
                  strokeWidth="2.5"
                />
              )}
              <text x={node.x} y={node.y + 8} textAnchor="middle" className="entity-label">
                {node.name}
              </text>
            </g>
          </g>
        ))}
      </g>

      <text x="60" y="38" className="diagram-board-label">
        PHASE 2 // CHEN ERD · 7 STRONG + 1 WEAK ENTITY · 9 RELATIONSHIPS
      </text>
    </DiagramViewport>
  );
}
