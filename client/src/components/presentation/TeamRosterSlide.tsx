import { useState } from 'react';

const members = [
  ['Abdallah Mohamed Farouk', 'Team Lead & Full-Stack / DB Architect'],
  ['Renad', 'ERD & Relational Modeling'],
  ['Mostafa', 'SQL DDL & Constraints Engineering'],
  ['Mohamed', 'DML Seeding & Transaction Testing'],
  ['Fatma', 'DQL Analytical Queries & Documentation']
];
const storageKey = 'clutchgrid-defense-student-ids';
export function TeamRosterSlide() {
  const [ids, setIds] = useState<string[]>(() => {
    try { const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null'); if (Array.isArray(saved) && saved.length === 5 && saved.every(id => typeof id === 'string')) return saved; } catch { /* An unavailable browser store does not block the presentation. */ }
    return members.map(() => '2025XXXX');
  });
  const [saved, setSaved] = useState(true);
  function update(index: number, value: string) {
    const next = ids.map((id, i) => index === i ? value : id); setIds(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); setSaved(true); } catch { setSaved(false); }
  }
  return <div className="team-slide"><div className="academic-banner"><strong>EELU — Computers & Information Technology</strong><span>LEVEL 2 / DS211 / ENGINEERING TEAM OF 5</span></div><div className="student-roster">{members.map(([name, role], index) => <section className={`student-card student-${index}`} key={name}><div className="student-index">{String(index + 1).padStart(2, '0')} //</div><div className="student-monogram" aria-hidden="true">{name.split(' ').slice(0, 2).map(word => word[0]).join('')}</div><h2>{name}</h2><p>{role}</p><label className="student-id"><span>ID //</span><input aria-label={`Student ID for ${name}`} value={ids[index]} maxLength={20} spellCheck={false} autoComplete="off" onChange={event => update(index, event.target.value)}/><span className="id-edit-hint">EDIT</span></label></section>)}</div><p className="academic-footnote">Student IDs are editable inline. {saved ? 'Changes are saved in this browser.' : 'Browser storage is unavailable; edits last for this slide session.'}</p></div>;
}
