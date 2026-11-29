// Obstbäume und Beerensträucher mit Pflegekalender (Monate 1–12).
export interface TreeTask { months: number[]; title: string; detail: string; prune?: boolean }
export interface TreeSpecies { id: string; name: string; kind: 'baum' | 'strauch'; summary: string; tasks: TreeTask[] }

const WINTERSCHNITT = (detail?: string): TreeTask => ({
  months: [1, 2, 3], prune: true, title: 'Winterschnitt',
  detail: detail ?? 'An einem frostfreien Tag (nicht unter −5 °C) schneiden. Zuerst totes Holz, dann nach innen wachsende, sich kreuzende und steil nach oben stehende Triebe (Konkurrenztriebe) entfernen. Ziel: lichte Krone, in die Sonne fällt.'
});
const MUMIEN: TreeTask = { months: [12, 1, 2], title: 'Fruchtmumien entfernen', detail: 'Eingetrocknete Früchte am Baum und am Boden entfernen, sie übertragen Monilia (Fruchtfäule).' };
const LEIMRING: TreeTask = { months: [10], title: 'Leimringe anlegen', detail: 'Leimring in Brusthöhe um den Stamm legen, gegen die flugunfähigen Weibchen des Frostspanners. Bis Februar kontrollieren.' };
const KALK: TreeTask = { months: [11, 12], title: 'Weißanstrich am Stamm', detail: 'Kalkanstrich schützt die Rinde vor Frostrissen durch Wintersonne. Besonders bei jungen Bäumen wichtig.' };
const WASSERSCHOSS: TreeTask = { months: [6, 7, 8], prune: true, title: 'Sommerschnitt: Wasserschosse', detail: 'Senkrecht nach oben wachsende junge Triebe ausreißen oder an der Basis abschneiden, solange sie noch grün sind.' };

export const TREES: TreeSpecies[] = [
  { id: 'apfel', name: 'Apfel', kind: 'baum', summary: 'Hauptschnitt im Winter (Jänner–März), Sommerschnitt bei starkem Wuchs.',
    tasks: [WINTERSCHNITT(), WASSERSCHOSS, { months: [6], title: 'Früchte ausdünnen', detail: 'Nach dem natürlichen Junifruchtfall auf 1–2 Früchte pro Büschel ausdünnen. Gibt größere Äpfel und verhindert, dass der Baum nur jedes zweite Jahr trägt.' },
      { months: [8, 9, 10], title: 'Ernte', detail: 'Reif, wenn sich der Apfel mit einer leichten Drehung vom Zweig löst und die Kerne braun sind.' }, LEIMRING, KALK, MUMIEN] },
  { id: 'birne', name: 'Birne', kind: 'baum', summary: 'Hauptschnitt im Winter, Birnen wachsen stark nach oben: Leitäste flacher stellen.',
    tasks: [WINTERSCHNITT(), WASSERSCHOSS, { months: [6, 7], title: 'Auf Birnengitterrost achten', detail: 'Orange Flecken auf den Blättern sind Gitterrost. Befallene Blätter entfernen. Der Pilz überwintert auf Wacholder in der Nähe.' },
      { months: [8, 9, 10], title: 'Ernte', detail: 'Viele Sorten pflückreif ernten und nachreifen lassen.' }, LEIMRING, KALK, MUMIEN] },
  { id: 'zwetschke', name: 'Zwetschke', kind: 'baum', summary: 'Steinobst: lieber nach der Ernte oder im Frühjahr schneiden, nicht im tiefen Winter.',
    tasks: [{ months: [3, 4], prune: true, title: 'Auslichtungsschnitt', detail: 'Steile und nach innen wachsende Triebe entfernen. Große Wunden vermeiden, Steinobst heilt schlechter.' },
      { months: [8, 9], title: 'Ernte', detail: 'Reif, wenn die Frucht auf leichten Druck nachgibt und sich vom Stiel löst.' },
      { months: [8, 9], prune: true, title: 'Schnitt nach der Ernte', detail: 'Abgetragenes und zu dichtes Holz herausnehmen. Wunden heilen im Spätsommer gut.' }, MUMIEN] },
  { id: 'kirsche', name: 'Kirsche', kind: 'baum', summary: 'Schnitt direkt nach der Ernte im Sommer, das verringert Gummifluss.',
    tasks: [{ months: [5], title: 'Schutz vor Kirschfruchtfliege', detail: 'Gelbtafeln ab Farbumschlag der Früchte aufhängen oder den Baum mit Netz abdecken.' },
      { months: [6, 7], title: 'Ernte', detail: 'Mit Stiel pflücken, dann halten sie länger.' },
      { months: [7, 8], prune: true, title: 'Sommerschnitt nach der Ernte', detail: 'Zu dichte, nach innen wachsende und abgetragene Äste entfernen. Kirschen im Winter möglichst nicht schneiden.' }, MUMIEN] },
  { id: 'weichsel', name: 'Weichsel (Sauerkirsche)', kind: 'baum', summary: 'Trägt am einjährigen Holz: nach der Ernte abgetragene Triebe zurückschneiden.',
    tasks: [{ months: [5, 6], prune: true, title: 'Monilia-Spitzendürre', detail: 'Welke Triebspitzen nach der Blüte sofort bis ins gesunde Holz zurückschneiden, etwa 15 cm darunter.' },
      { months: [6, 7], title: 'Ernte', detail: 'Reife Früchte lösen sich leicht vom Stiel.' },
      { months: [7, 8], prune: true, title: 'Schnitt nach der Ernte', detail: 'Abgetragene, lang herabhängende Triebe auf einen jungen Seitentrieb zurückschneiden.' }, MUMIEN] },
  { id: 'marille', name: 'Marille', kind: 'baum', summary: 'Schnitt nach der Ernte oder zur Blüte. Blüte ist frostgefährdet.',
    tasks: [{ months: [3, 4], title: 'Blüte vor Spätfrost schützen', detail: 'Bei Frostgefahr in der Blüte den Baum nachts mit Vlies abdecken.' },
      { months: [7], title: 'Ernte', detail: 'Am Baum ausreifen lassen, dann sind sie am aromatischsten.' },
      { months: [7, 8], prune: true, title: 'Schnitt nach der Ernte', detail: 'Zu dichte und abgetragene Triebe entfernen. Große Schnittwunden vermeiden.' }, KALK, MUMIEN] },
  { id: 'pfirsich', name: 'Pfirsich', kind: 'baum', summary: 'Trägt nur am einjährigen Holz: jedes Jahr kräftig schneiden, am besten zur Blüte.',
    tasks: [{ months: [1, 2], title: 'Kräuselkrankheit vorbeugen', detail: 'Die Infektion passiert beim Knospenaufbruch. Regenschutz (Dach) oder eine vorbeugende Behandlung muss vor dem Schwellen der Knospen erfolgen.' },
      { months: [3, 4], prune: true, title: 'Schnitt zur Blüte', detail: 'Abgetragene Triebe entfernen, Fruchttriebe auf etwa 8–10 Blütenknospen einkürzen. Zur Blüte sieht man gut, wo Früchte kommen.' },
      { months: [7, 8, 9], title: 'Ernte', detail: 'Reif, wenn die Grundfarbe von Grün zu Gelb wechselt.' }, MUMIEN] },
  { id: 'quitte', name: 'Quitte', kind: 'baum', summary: 'Wenig Schnitt nötig, nur alle paar Jahre auslichten.',
    tasks: [{ months: [2, 3], prune: true, title: 'Auslichten', detail: 'Nur zu dichte und kreuzende Äste entfernen. Quitten tragen an den Triebenden, nicht einkürzen.' },
      { months: [10], title: 'Ernte', detail: 'Vor dem ersten Frost ernten, wenn die Früchte gelb sind und duften.' }] },
  { id: 'walnuss', name: 'Walnuss', kind: 'baum', summary: 'Nur im Spätsommer schneiden, im Winter und Frühjahr blutet der Baum stark.',
    tasks: [{ months: [8, 9], prune: true, title: 'Schnitt (nur bei Bedarf)', detail: 'Störende oder tote Äste im Spätsommer entfernen. Walnüsse brauchen sonst kaum Schnitt.' },
      { months: [9, 10], title: 'Ernte', detail: 'Herabgefallene Nüsse täglich aufsammeln und trocknen, sonst schimmeln sie.' }] },
  { id: 'johannisbeere', name: 'Ribisel (Johannisbeere)', kind: 'strauch', summary: 'Nach der Ernte die ältesten Triebe bodennah entfernen.',
    tasks: [{ months: [6, 7], title: 'Ernte', detail: 'Ganze Rispen pflücken, wenn alle Beeren gefärbt sind.' },
      { months: [8, 9], prune: true, title: 'Auslichten nach der Ernte', detail: 'Triebe älter als 3–4 Jahre bodennah abschneiden. 8–10 kräftige Triebe unterschiedlichen Alters stehen lassen.' }] },
  { id: 'stachelbeere', name: 'Stachelbeere', kind: 'strauch', summary: 'Luftig halten gegen Mehltau, alte Triebe regelmäßig entfernen.',
    tasks: [{ months: [6, 7], title: 'Ernte', detail: 'Für Kompott etwas früher, zum Naschen voll ausgereift pflücken.' },
      { months: [6, 7], title: 'Auf Mehltau achten', detail: 'Weißer, später brauner Belag auf Trieben und Früchten. Befallene Triebspitzen entfernen.' },
      { months: [8, 9], prune: true, title: 'Auslichten nach der Ernte', detail: 'Alte und am Boden liegende Triebe entfernen, Strauch luftig halten.' }] },
  { id: 'himbeere', name: 'Sommerhimbeere', kind: 'strauch', summary: 'Trägt an den Ruten des Vorjahrs: nach der Ernte abgetragene Ruten bodennah abschneiden.',
    tasks: [{ months: [6, 7], title: 'Ernte', detail: 'Alle zwei Tage durchpflücken.' },
      { months: [8], prune: true, title: 'Abgetragene Ruten entfernen', detail: 'Die Ruten, die getragen haben, bodennah abschneiden. Pro Meter 8–10 kräftige junge Ruten stehen lassen.' }] },
  { id: 'herbsthimbeere', name: 'Herbsthimbeere', kind: 'strauch', summary: 'Trägt an den diesjährigen Ruten: im Spätwinter alle Ruten bodennah abschneiden.',
    tasks: [{ months: [2, 3], prune: true, title: 'Alle Ruten bodennah abschneiden', detail: 'Herbsthimbeeren treiben jedes Jahr neu aus und tragen im selben Jahr. Ein radikaler Rückschnitt beugt auch der Rutenkrankheit vor.' },
      { months: [8, 9, 10], title: 'Ernte', detail: 'Bis zum ersten Frost laufend ernten.' }] },
  { id: 'brombeere', name: 'Brombeere', kind: 'strauch', summary: 'Abgetragene Ruten nach der Ernte oder im Frühjahr entfernen, Jungruten anbinden.',
    tasks: [{ months: [3], prune: true, title: 'Ruten auslichten', detail: 'Abgetragene Ruten vom Vorjahr bodennah entfernen, 4–6 junge Ruten fächerförmig anbinden.' },
      { months: [6, 7], prune: true, title: 'Geiztriebe einkürzen', detail: 'Seitentriebe der jungen Ruten auf 2–3 Augen einkürzen.' },
      { months: [8, 9], title: 'Ernte', detail: 'Reif, wenn die Beeren tiefschwarz und weich sind.' }] },
  { id: 'heidelbeere', name: 'Heidelbeere', kind: 'strauch', summary: 'Braucht sauren Boden (Moorbeet). Ab dem 4. Jahr alte Triebe herausnehmen.',
    tasks: [{ months: [2, 3], prune: true, title: 'Auslichten', detail: 'Triebe älter als 4 Jahre bodennah entfernen.' },
      { months: [7, 8], title: 'Ernte', detail: 'Mehrmals durchpflücken, Beeren reifen nacheinander.' },
      { months: [4], title: 'Mulchen und sauer düngen', detail: 'Mit Rindenmulch oder Nadelstreu mulchen, keinen Kalk und keinen normalen Kompost geben.' }] },
  { id: 'weinrebe', name: 'Weinrebe', kind: 'strauch', summary: 'Winterschnitt auf Zapfen oder Strecker, im Sommer Geiztriebe entfernen.',
    tasks: [WINTERSCHNITT('Im Spätwinter auf Zapfen (2 Augen) oder Strecker (6–8 Augen) zurückschneiden. Nicht zu spät, sonst blutet die Rebe.'),
      { months: [6, 7], prune: true, title: 'Ausgeizen und Laubarbeit', detail: 'Geiztriebe entfernen, Triebe einige Blätter über der letzten Traube kappen. Trauben teilweise freistellen.' },
      { months: [9, 10], title: 'Ernte', detail: 'Reif, wenn die Kerne braun sind und die Beeren süß schmecken.' }] }
];

export const TREE_BY_ID: Record<string, TreeSpecies> = Object.fromEntries(TREES.map((t) => [t.id, t]));

export const TREE_FORMS = ['Hochstamm', 'Halbstamm', 'Buschbaum', 'Spindel', 'Spalier', 'Säule', 'Strauch'];
