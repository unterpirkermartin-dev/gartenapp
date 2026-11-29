// Allgemeine Gartenarbeiten je Monat (Mitteleuropa, tiefere Lagen).
export const MONTH_NAMES = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export const MONTHLY: Record<number, { title: string; detail: string }[]> = {
  1: [{ title: 'Anbauplan für die Saison', detail: 'Saatgut sichten, Beete für dieses Jahr planen. Die Vorschläge für leere Beete helfen dabei.' },
      { title: 'Wintergemüse ernten', detail: 'Porree, Grünkohl, Vogerlsalat und Pastinaken an frostfreien Tagen ernten.' }],
  2: [{ title: 'Anzucht starten', detail: 'Paprika, Melanzani und Sellerie auf der hellen Fensterbank vorziehen.' },
      { title: 'Saatgut und Material besorgen', detail: 'Anzuchterde, Töpfe, Vlies und Etiketten bereitlegen.' }],
  3: [{ title: 'Beete vorbereiten', detail: 'Abgetrockneten Boden lockern (nicht umgraben), reifen Kompost oberflächlich einarbeiten.' },
      { title: 'Erste Aussaaten', detail: 'Radieschen, Spinat, Erbsen, Karotten und Salat ins Freie oder Hochbeet säen.' }],
  4: [{ title: 'Vlies bereithalten', detail: 'Bei Spätfrostgefahr Jungpflanzen und Obstblüten nachts abdecken.' },
      { title: 'Tomaten vorziehen', detail: 'Tomaten, Gurken und Kürbis auf der Fensterbank anziehen.' }],
  5: [{ title: 'Nach den Eisheiligen auspflanzen', detail: 'Ab Mitte Mai Tomaten, Paprika, Gurken, Zucchini und Kürbis ins Freie setzen.' },
      { title: 'Schnecken kontrollieren', detail: 'Abends kontrollieren, Bretter als Verstecke auslegen und morgens absammeln.' }],
  6: [{ title: 'Mulchen', detail: 'Rasenschnitt dünn zwischen die Reihen streuen, das hält den Boden feucht.' },
      { title: 'Richtig gießen', detail: 'Früh morgens und durchdringend gießen statt täglich ein wenig.' }],
  7: [{ title: 'Nachsaaten', detail: 'Abgeerntete Beete mit Buschbohnen, Endivie, Chinakohl oder Fenchel neu bepflanzen.' },
      { title: 'Tomaten ausgeizen', detail: 'Seitentriebe in den Blattachseln regelmäßig ausbrechen.' }],
  8: [{ title: 'Erdbeeren neu pflanzen', detail: 'Bester Zeitpunkt für neue Erdbeerbeete, Ableger der eigenen Pflanzen nutzen.' },
      { title: 'Vogerlsalat säen', detail: 'Ab Mitte August auf freien Beeten säen, Ernte bis ins Frühjahr.' }],
  9: [{ title: 'Gründüngung säen', detail: 'Phacelia oder Senf auf leere Beete säen, das schützt und verbessert den Boden über den Winter.' },
      { title: 'Ernte einlagern', detail: 'Kürbisse nachreifen lassen, Erdäpfel und Zwiebeln trocken und kühl lagern.' }],
  10: [{ title: 'Knoblauch stecken', detail: 'Zehen 5 cm tief stecken, Ernte im nächsten Sommer.' },
       { title: 'Laub nutzen', detail: 'Laub als Mulch auf Beete und unter Sträucher, kranke Blätter in den Restmüll.' }],
  11: [{ title: 'Kübelpflanzen schützen', detail: 'Frostempfindliche Töpfe ins Haus oder geschützt an die Hauswand stellen, Töpfe mit Vlies umwickeln.' },
       { title: 'Leere Beete mulchen', detail: 'Mit Laub, Stroh oder Kompost abdecken, nackter Boden verliert Struktur und Nährstoffe.' }],
  12: [{ title: 'Gartenjahr auswerten', detail: 'Was ist gut gewachsen, was nicht? Notizen im Tagebuch der Beete ergänzen.' },
       { title: 'Werkzeug pflegen', detail: 'Scheren schärfen und ölen, dann ist im Februar alles bereit für den Obstbaumschnitt.' }]
};

export const monthRange = (months: number[] | undefined): string => {
  if (!months || months.length === 0) return '';
  const s = [...months].sort((a, b) => a - b);
  // Zusammenhängende Bereiche bilden (mit Jahreswechsel)
  const groups: number[][] = [];
  for (const m of s) {
    const g = groups[groups.length - 1];
    if (g && m === g[g.length - 1] + 1) g.push(m); else groups.push([m]);
  }
  if (groups.length > 1 && groups[0][0] === 1 && groups[groups.length - 1].slice(-1)[0] === 12) {
    const first = groups.shift()!; groups[groups.length - 1].push(...first);
  }
  return groups.map((g) => g.length === 1 ? MONTH_NAMES[g[0] - 1] : `${MONTH_NAMES[g[0] - 1]}–${MONTH_NAMES[g[g.length - 1] - 1]}`).join(', ');
};
