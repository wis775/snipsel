// Startvorlagen, werden beim ersten Start gespeichert.
const DEFAULT_TEMPLATES = [
  {
    id: "story",
    name: "User Story",
    trigger: ";story",
    text:
`Als <Rolle>
möchte ich <Ziel>,
damit <Nutzen>.

Akzeptanzkriterien:
- 
- 

Notizen:
`
  },
  {
    id: "groom",
    name: "Backlog Grooming",
    trigger: ";groom",
    text:
`Backlog Grooming:
- Verständnis geklärt: 
- Offene Fragen: 
- Abhängigkeiten: 
- Schätzung: 
- Ready: ja / nein
`
  },
  {
    id: "feature",
    name: "Feature Planning",
    trigger: ";feature",
    text:
`Feature Planning:
- Ziel: 
- Umfang (in scope): 
- Nicht im Umfang: 
- Risiken: 
- Nächste Schritte: 
`
  }
];
