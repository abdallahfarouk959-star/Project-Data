import { useEffect } from 'react';

const members = [
  { name: 'Abdallah Mohamed Farouk', initials: 'AM', id: '2501739' },
  { name: 'Mostafa Khaled Hagag', initials: 'MK', id: '2502299' },
  { name: 'Renad Ahmed Mowafy', initials: 'RA', id: '2500751' },
  { name: 'Fatma Alzahraa Atef', initials: 'FA', id: '2500869' },
  { name: 'Mohamed Ahmed Ghanem', initials: 'MA', id: '2500172' }
];

export function TeamRosterSlide() {
  useEffect(() => {
    try {
      localStorage.removeItem('esports-db-defense-student-ids');
      localStorage.removeItem('clutchgrid-defense-student-ids');
    } catch {
      /* Ignore storage access errors in restricted browsers. */
    }
  }, []);

  return (
    <div className="team-slide">
      <div className="academic-banner">
        <strong>EELU — Computers &amp; Information Technology</strong>
        <span>LEVEL 2 / DS211 / TEAM #12</span>
      </div>
      <div className="student-roster">
        {members.map((member, index) => (
          <section className={`student-card student-${index}`} key={member.id}>
            <div className="student-index">{String(index + 1).padStart(2, '0')} //</div>
            <div className="student-monogram" aria-hidden="true">{member.initials}</div>
            <h2>{member.name}</h2>
            <div className="student-id" aria-label={`University ID ${member.id}`}>
              <span>ID //</span>
              <strong>{member.id}</strong>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
