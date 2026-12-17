// Startvorlagen, werden beim ersten Start in der Browsersprache gespeichert.
const DEFAULT_TEMPLATES = {
  en: [
    { id: "story", name: "User Story", trigger: ";story",
      text: "As a <role>\nI want <goal>\nso that <benefit>.\n\nAcceptance criteria:\n- \n- \n\nNotes:\n" },
    { id: "groom", name: "Backlog Grooming", trigger: ";groom",
      text: "Backlog grooming:\n- Understanding clarified: \n- Open questions: \n- Dependencies: \n- Estimate: \n- Ready: yes / no\n" },
    { id: "feature", name: "Feature Planning", trigger: ";feature",
      text: "Feature planning:\n- Goal: \n- In scope: \n- Out of scope: \n- Risks: \n- Next steps: \n" }
  ],
  de: [
    { id: "story", name: "User Story", trigger: ";story",
      text: "Als <Rolle>\nmöchte ich <Ziel>,\ndamit <Nutzen>.\n\nAkzeptanzkriterien:\n- \n- \n\nNotizen:\n" },
    { id: "groom", name: "Backlog Grooming", trigger: ";groom",
      text: "Backlog Grooming:\n- Verständnis geklärt: \n- Offene Fragen: \n- Abhängigkeiten: \n- Schätzung: \n- Ready: ja / nein\n" },
    { id: "feature", name: "Feature Planning", trigger: ";feature",
      text: "Feature Planning:\n- Ziel: \n- Umfang (in scope): \n- Nicht im Umfang: \n- Risiken: \n- Nächste Schritte: \n" }
  ]
};
