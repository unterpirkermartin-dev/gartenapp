// Pflanzendatenbank. Monate 1–12, Zeiten für tiefere Lagen in Österreich.
export type Feeder = 'stark' | 'mittel' | 'schwach';
export type Sun = 'voll' | 'halb' | 'schatten';
export type PlantKind = 'gemuese' | 'kraut' | 'blume' | 'obst';

export interface Plant {
  id: string;
  name: string;
  kind: PlantKind;
  family: string;
  feeder: Feeder;
  sun: Sun[];
  pre?: number[];   // vorziehen (Fensterbank)
  sow?: number[];   // direkt säen
  plant?: number[]; // auspflanzen / stecken
  harvest: number[];
  spacing: [number, number]; // Reihenabstand, Abstand in der Reihe (cm)
  good: string[];
  bad: string[];
  pot?: boolean;
  perennial?: boolean;
  tip?: string;
}

const KOHL = ['kohlrabi', 'brokkoli', 'karfiol', 'kraut', 'gruenkohl', 'kohlsprossen', 'chinakohl'];
const BOHNEN = ['buschbohne', 'stangenbohne'];
const LAUCH = ['zwiebel', 'knoblauch', 'porree', 'schnittlauch'];
const r = (a: number, b: number) => { const o: number[] = []; for (let m = a; m <= b; m++) o.push(m); return o; };

const kohl = (id: string, name: string, feeder: Feeder, pre: number[], plant: number[], harvest: number[], tip?: string): Plant => ({
  id, name, kind: 'gemuese', family: 'Kreuzblütler', feeder, sun: ['voll', 'halb'], pre, plant, harvest, spacing: [50, 50],
  good: ['sellerie', 'salat', 'spinat', 'buschbohne', 'erbse', 'tomate', 'dill', 'porree', 'rote_ruebe', 'kamille', 'thymian', 'salbei', 'minze', 'kapuzinerkresse'],
  bad: ['zwiebel', 'knoblauch', 'erdbeere'], tip
});

export const PLANTS: Plant[] = [
  { id: 'tomate', name: 'Tomate', kind: 'gemuese', family: 'Nachtschattengewächse', feeder: 'stark', sun: ['voll'], pre: [3, 4], plant: [5, 6], harvest: r(7, 10), spacing: [80, 60], pot: true,
    good: ['basilikum', 'petersilie', 'karotte', 'zwiebel', 'knoblauch', 'porree', 'salat', 'spinat', 'kapuzinerkresse', 'ringelblume', 'tagetes', ...KOHL], bad: ['kartoffel', 'fenchel', 'erbse', 'gurke', 'rote_ruebe'],
    tip: 'Erst nach den Eisheiligen (Mitte Mai) auspflanzen. Regelmäßig ausgeizen, Blätter trocken halten (Regendach gegen Kraut- und Braunfäule).' },
  { id: 'paprika', name: 'Paprika & Pfefferoni', kind: 'gemuese', family: 'Nachtschattengewächse', feeder: 'stark', sun: ['voll'], pre: [2, 3], plant: [5, 6], harvest: r(7, 10), spacing: [50, 40], pot: true,
    good: ['basilikum', 'karotte', 'zwiebel', 'petersilie', 'tomate'], bad: ['fenchel', 'erbse'], tip: 'Braucht viel Wärme, ideal an einer warmen Hauswand oder im Glashaus.' },
  { id: 'melanzani', name: 'Melanzani', kind: 'gemuese', family: 'Nachtschattengewächse', feeder: 'stark', sun: ['voll'], pre: [2, 3], plant: [5, 6], harvest: [8, 9], spacing: [60, 50], pot: true,
    good: ['buschbohne', 'basilikum', 'spinat', 'salat'], bad: ['kartoffel', 'fenchel'], tip: 'Sehr wärmebedürftig, im Freien nur an geschützten, sonnigen Stellen.' },
  { id: 'kartoffel', name: 'Erdäpfel', kind: 'gemuese', family: 'Nachtschattengewächse', feeder: 'stark', sun: ['voll'], plant: [4, 5], harvest: r(6, 9), spacing: [65, 35],
    good: ['buschbohne', 'saubohne', 'kohlrabi', 'spinat', 'kapuzinerkresse', 'ringelblume', 'tagetes'], bad: ['tomate', 'sellerie', 'kuerbis', 'gurke', 'zucchini', 'erbse', 'melanzani'],
    tip: 'Vorkeimen ab März bringt frühere Ernte. Anhäufeln, sobald das Kraut 15–20 cm hoch ist.' },
  { id: 'gurke', name: 'Gurke', kind: 'gemuese', family: 'Kürbisgewächse', feeder: 'stark', sun: ['voll'], pre: [4], sow: [5, 6], plant: [5, 6], harvest: r(7, 9), spacing: [100, 40], pot: true,
    good: ['dill', 'buschbohne', 'erbse', 'salat', 'zwiebel', 'kohlrabi', 'sellerie', 'borretsch', 'zuckermais', 'knoblauch', 'schnittlauch'], bad: ['tomate', 'kartoffel', 'radieschen', 'salbei', 'zucchini', 'kuerbis'],
    tip: 'Gleichmäßig mit warmem Wasser gießen, Rankhilfe spart Platz.' },
  { id: 'zucchini', name: 'Zucchini', kind: 'gemuese', family: 'Kürbisgewächse', feeder: 'stark', sun: ['voll'], pre: [4], sow: [5], plant: [5, 6], harvest: r(6, 9), spacing: [100, 100],
    good: ['buschbohne', 'stangenbohne', 'zwiebel', 'kapuzinerkresse', 'zuckermais', 'ringelblume', 'borretsch', 'salat'], bad: ['kartoffel', 'gurke', 'kuerbis'],
    tip: 'Eine bis zwei Pflanzen reichen für eine Familie. Früchte jung ernten.' },
  { id: 'kuerbis', name: 'Kürbis', kind: 'gemuese', family: 'Kürbisgewächse', feeder: 'stark', sun: ['voll'], pre: [4], sow: [5], plant: [5, 6], harvest: [9, 10], spacing: [150, 120],
    good: ['zuckermais', 'stangenbohne', 'buschbohne', 'kapuzinerkresse', 'ringelblume', 'zwiebel'], bad: ['kartoffel', 'gurke', 'zucchini'],
    tip: 'Braucht viel Platz. Gut auf oder neben dem Kompost.' },
  kohl('kohlrabi', 'Kohlrabi', 'mittel', r(2, 7), r(4, 8), r(5, 10), 'Schnell wachsend, ideal als Vor- oder Nachkultur.'),
  kohl('brokkoli', 'Brokkoli', 'stark', r(3, 6), r(4, 7), r(6, 10), 'Nach dem Haupttrieb wachsen Seitentriebe nach, weiter ernten.'),
  kohl('karfiol', 'Karfiol', 'stark', r(3, 5), r(4, 7), r(6, 10), 'Blume mit eigenen Blättern abdecken, damit sie weiß bleibt.'),
  kohl('kraut', 'Kraut (Weiß- und Rotkraut)', 'stark', r(3, 5), r(4, 6), r(7, 11)),
  kohl('gruenkohl', 'Grünkohl', 'stark', [5, 6], [6, 7], [11, 12, 1, 2], 'Wird nach dem ersten Frost milder und süßer.'),
  kohl('kohlsprossen', 'Kohlsprossen', 'stark', [4, 5], [5, 6], [10, 11, 12, 1], 'Erntet man von unten nach oben, Frost verbessert den Geschmack.'),
  { ...kohl('chinakohl', 'Chinakohl', 'mittel', [], [7, 8], [9, 10, 11], 'Erst ab Juli säen, sonst schießt er.'), sow: [7, 8] },
  { id: 'radieschen', name: 'Radieschen', kind: 'gemuese', family: 'Kreuzblütler', feeder: 'schwach', sun: ['voll', 'halb'], sow: r(3, 9), harvest: r(4, 10), spacing: [15, 5], pot: true,
    good: ['karotte', 'salat', 'spinat', 'erbse', 'buschbohne', 'kohlrabi', 'tomate', 'kapuzinerkresse', 'petersilie', 'mangold'], bad: ['gurke'],
    tip: 'Alle zwei bis drei Wochen nachsäen. Gut als Markiersaat zwischen Karotten.' },
  { id: 'rettich', name: 'Rettich', kind: 'gemuese', family: 'Kreuzblütler', feeder: 'mittel', sun: ['voll', 'halb'], sow: r(3, 8), harvest: r(5, 10), spacing: [25, 15],
    good: ['karotte', 'salat', 'spinat', 'erbse', 'buschbohne', 'kohlrabi', 'tomate'], bad: ['gurke'] },
  { id: 'rucola', name: 'Rucola', kind: 'gemuese', family: 'Kreuzblütler', feeder: 'schwach', sun: ['voll', 'halb'], sow: r(3, 9), harvest: r(4, 10), spacing: [20, 5], pot: true,
    good: ['salat', 'spinat', 'karotte', 'buschbohne'], bad: [], tip: 'Im Hochsommer schießt Rucola schnell, besser im Frühjahr und Herbst säen.' },
  { id: 'karotte', name: 'Karotte', kind: 'gemuese', family: 'Doldenblütler', feeder: 'mittel', sun: ['voll'], sow: r(3, 6), harvest: r(6, 11), spacing: [25, 4],
    good: ['zwiebel', 'porree', 'salat', 'radieschen', 'erbse', 'tomate', 'schnittlauch', 'dill', 'knoblauch', 'mangold', 'salbei', 'rettich', 'paprika'], bad: [],
    tip: 'Reihen mit Zwiebeln oder Porree mischen, das hält die Möhrenfliege fern.' },
  { id: 'pastinake', name: 'Pastinake', kind: 'gemuese', family: 'Doldenblütler', feeder: 'mittel', sun: ['voll', 'halb'], sow: [3, 4, 5], harvest: [10, 11, 12, 1, 2, 3], spacing: [35, 10],
    good: ['zwiebel', 'porree', 'salat', 'radieschen'], bad: [], tip: 'Keimt langsam (bis 4 Wochen). Winterhart, kann im Beet bleiben.' },
  { id: 'sellerie', name: 'Sellerie', kind: 'gemuese', family: 'Doldenblütler', feeder: 'stark', sun: ['voll', 'halb'], pre: [2, 3], plant: [5], harvest: [9, 10, 11], spacing: [40, 40],
    good: ['porree', ...KOHL, 'tomate', 'buschbohne', 'gurke', 'spinat'], bad: ['kartoffel', 'salat', 'zuckermais'], tip: 'Nicht zu tief pflanzen, die Knolle soll aus der Erde schauen.' },
  { id: 'petersilie', name: 'Petersilie', kind: 'kraut', family: 'Doldenblütler', feeder: 'schwach', sun: ['voll', 'halb'], sow: r(3, 7), harvest: r(5, 11), spacing: [25, 10], pot: true,
    good: ['tomate', 'zwiebel', 'radieschen', 'porree', 'paprika'], bad: ['salat'], tip: 'Nicht jedes Jahr an dieselbe Stelle säen, sie verträgt sich nicht mit sich selbst.' },
  { id: 'dill', name: 'Dill', kind: 'kraut', family: 'Doldenblütler', feeder: 'schwach', sun: ['voll'], sow: r(4, 7), harvest: r(6, 9), spacing: [25, 10], pot: true,
    good: ['gurke', 'karotte', 'salat', ...KOHL, 'zwiebel', 'erbse', 'rote_ruebe'], bad: ['fenchel'] },
  { id: 'fenchel', name: 'Knollenfenchel', kind: 'gemuese', family: 'Doldenblütler', feeder: 'mittel', sun: ['voll'], sow: [6, 7], harvest: [9, 10], spacing: [40, 30],
    good: ['salat', 'gurke', 'erbse', 'endivie', 'feldsalat'], bad: ['tomate', 'dill', 'paprika', 'buschbohne', 'melanzani', 'kohlrabi'], tip: 'Ab Ende Juni säen, frühere Saat schießt leicht.' },
  { id: 'buschbohne', name: 'Buschbohne', kind: 'gemuese', family: 'Hülsenfrüchtler', feeder: 'schwach', sun: ['voll'], sow: [5, 6, 7], harvest: r(7, 9), spacing: [40, 10],
    good: ['kartoffel', 'gurke', ...KOHL, 'salat', 'sellerie', 'bohnenkraut', 'tomate', 'rote_ruebe', 'mangold', 'erdbeere', 'zucchini', 'melanzani', 'zuckermais'], bad: [...LAUCH, 'erbse', 'fenchel'],
    tip: 'Erst säen, wenn der Boden warm ist (ab Mitte Mai). Bohnen verbessern den Boden mit Stickstoff.' },
  { id: 'stangenbohne', name: 'Stangenbohne', kind: 'gemuese', family: 'Hülsenfrüchtler', feeder: 'schwach', sun: ['voll'], sow: [5, 6], harvest: r(7, 10), spacing: [60, 50],
    good: ['zuckermais', 'kuerbis', 'zucchini', 'salat', ...KOHL, 'bohnenkraut', 'gurke'], bad: [...LAUCH, 'erbse', 'fenchel'], tip: 'Stangen oder Rankgitter vor der Aussaat aufstellen.' },
  { id: 'erbse', name: 'Erbse', kind: 'gemuese', family: 'Hülsenfrüchtler', feeder: 'schwach', sun: ['voll', 'halb'], sow: [3, 4, 5], harvest: [6, 7], spacing: [40, 5],
    good: ['karotte', 'radieschen', 'kohlrabi', 'salat', 'gurke', 'spinat', 'fenchel', 'dill', 'zucchini', 'rettich'], bad: [...BOHNEN, 'tomate', ...LAUCH, 'kartoffel', 'paprika'],
    tip: 'Verträgt leichten Frost, früh säen. Reisig oder Netz als Rankhilfe.' },
  { id: 'saubohne', name: 'Puffbohne', kind: 'gemuese', family: 'Hülsenfrüchtler', feeder: 'schwach', sun: ['voll'], sow: [2, 3, 4], harvest: [6, 7], spacing: [40, 15],
    good: ['kartoffel', 'salat', 'spinat', 'bohnenkraut'], bad: ['zwiebel', 'knoblauch'], tip: 'Sehr früh säen. Triebspitzen bei Läusebefall abknipsen.' },
  { id: 'salat', name: 'Salat (Häuptel, Pflücksalat)', kind: 'gemuese', family: 'Korbblütler', feeder: 'schwach', sun: ['voll', 'halb'], pre: [2, 3], sow: r(3, 8), plant: r(4, 8), harvest: r(5, 10), spacing: [30, 30], pot: true,
    good: ['karotte', 'radieschen', ...KOHL, 'erdbeere', 'tomate', 'gurke', 'zwiebel', 'dill', 'erbse', ...BOHNEN, 'porree', 'rettich', 'fenchel'], bad: ['petersilie', 'sellerie'],
    tip: 'Hoch pflanzen („Salat soll im Wind flattern“). Im Sommer hitzefeste Sorten wählen.' },
  { id: 'endivie', name: 'Endivie', kind: 'gemuese', family: 'Korbblütler', feeder: 'mittel', sun: ['voll', 'halb'], sow: [6, 7], plant: [7, 8], harvest: [9, 10, 11], spacing: [35, 35],
    good: ['fenchel', 'porree', ...KOHL], bad: [], tip: 'Typische Nachkultur für den Herbst.' },
  { id: 'feldsalat', name: 'Vogerlsalat', kind: 'gemuese', family: 'Baldriangewächse', feeder: 'schwach', sun: ['voll', 'halb'], sow: [8, 9, 10], harvest: [10, 11, 12, 1, 2, 3], spacing: [15, 5],
    good: ['zwiebel', 'porree', 'erdbeere', ...KOHL, 'fenchel'], bad: [], tip: 'Winterhart, ideale Nachkultur auf abgeernteten Beeten.' },
  { id: 'zwiebel', name: 'Zwiebel', kind: 'gemuese', family: 'Lauchgewächse', feeder: 'schwach', sun: ['voll'], sow: [3, 4], plant: [3, 4], harvest: [7, 8, 9], spacing: [25, 8],
    good: ['karotte', 'erdbeere', 'gurke', 'salat', 'tomate', 'rote_ruebe', 'dill', 'paprika', 'zucchini', 'feldsalat', 'pastinake', 'kamille'], bad: [...BOHNEN, 'erbse', 'saubohne', ...KOHL],
    tip: 'Steckzwiebeln sind am einfachsten. Ernten, wenn das Laub umfällt.' },
  { id: 'knoblauch', name: 'Knoblauch', kind: 'gemuese', family: 'Lauchgewächse', feeder: 'schwach', sun: ['voll'], plant: [9, 10, 3], harvest: [6, 7, 8], spacing: [25, 12],
    good: ['erdbeere', 'tomate', 'karotte', 'rote_ruebe', 'gurke'], bad: [...BOHNEN, 'erbse', 'saubohne', ...KOHL], tip: 'Herbstpflanzung im Oktober bringt die größten Knollen.' },
  { id: 'porree', name: 'Porree', kind: 'gemuese', family: 'Lauchgewächse', feeder: 'stark', sun: ['voll'], pre: [2, 3, 4], plant: [5, 6, 7], harvest: [9, 10, 11, 12, 1, 2], spacing: [35, 15],
    good: ['sellerie', 'karotte', 'tomate', 'erdbeere', 'salat', 'endivie', ...KOHL, 'feldsalat', 'pastinake'], bad: [...BOHNEN, 'erbse', 'rote_ruebe'], tip: 'Tief pflanzen und anhäufeln, dann wird der Schaft lang und weiß.' },
  { id: 'schnittlauch', name: 'Schnittlauch', kind: 'kraut', family: 'Lauchgewächse', feeder: 'schwach', sun: ['voll', 'halb'], sow: [3, 4], plant: [4, 5], harvest: r(3, 10), spacing: [25, 20], pot: true, perennial: true,
    good: ['karotte', 'tomate', 'erdbeere', 'gurke'], bad: [...BOHNEN, 'erbse'], tip: 'Mehrjährig. Blüten sind essbar, für mehr Blattmasse aber abschneiden.' },
  { id: 'spinat', name: 'Spinat', kind: 'gemuese', family: 'Fuchsschwanzgewächse', feeder: 'mittel', sun: ['voll', 'halb'], sow: [3, 4, 8, 9], harvest: [4, 5, 6, 10, 11], spacing: [25, 5],
    good: [...KOHL, 'kartoffel', 'tomate', 'erdbeere', 'radieschen', ...BOHNEN, 'sellerie', 'rhabarber'], bad: ['rote_ruebe', 'mangold'], tip: 'Schießt im Sommer, daher Frühjahrs- und Herbstkultur.' },
  { id: 'mangold', name: 'Mangold', kind: 'gemuese', family: 'Fuchsschwanzgewächse', feeder: 'mittel', sun: ['voll', 'halb'], sow: r(4, 7), harvest: r(6, 11), spacing: [40, 30],
    good: [...KOHL, 'karotte', 'radieschen', 'buschbohne', 'salat'], bad: ['spinat', 'rote_ruebe'], tip: 'Äußere Blätter ernten, das Herz wächst weiter.' },
  { id: 'rote_ruebe', name: 'Rote Rüben', kind: 'gemuese', family: 'Fuchsschwanzgewächse', feeder: 'mittel', sun: ['voll', 'halb'], sow: r(4, 6), harvest: r(7, 10), spacing: [30, 10],
    good: ['zwiebel', 'knoblauch', 'kohlrabi', 'buschbohne', 'salat', 'dill'], bad: ['spinat', 'mangold', 'porree', 'tomate', 'zuckermais'] },
  { id: 'basilikum', name: 'Basilikum', kind: 'kraut', family: 'Lippenblütler', feeder: 'mittel', sun: ['voll'], pre: [3, 4], plant: [5, 6], harvest: r(6, 9), spacing: [25, 25], pot: true,
    good: ['tomate', 'paprika', 'gurke', 'melanzani'], bad: [], tip: 'Kälteempfindlich, erst ab Mitte Mai ins Freie. Triebspitzen regelmäßig ernten.' },
  { id: 'bohnenkraut', name: 'Bohnenkraut', kind: 'kraut', family: 'Lippenblütler', feeder: 'schwach', sun: ['voll'], sow: [4, 5], harvest: r(6, 9), spacing: [25, 20], pot: true,
    good: [...BOHNEN, 'saubohne', 'salat'], bad: [], tip: 'Hält Läuse von den Bohnen fern.' },
  { id: 'thymian', name: 'Thymian', kind: 'kraut', family: 'Lippenblütler', feeder: 'schwach', sun: ['voll'], plant: [4, 5], harvest: r(5, 9), spacing: [30, 30], pot: true, perennial: true,
    good: [...KOHL, 'erdbeere'], bad: [], tip: 'Mag trockenen, mageren Boden. Nach der Blüte leicht zurückschneiden.' },
  { id: 'salbei', name: 'Salbei', kind: 'kraut', family: 'Lippenblütler', feeder: 'schwach', sun: ['voll'], plant: [4, 5], harvest: r(5, 10), spacing: [40, 40], pot: true, perennial: true,
    good: [...KOHL, 'karotte'], bad: ['gurke'], tip: 'Im Frühjahr um ein Drittel zurückschneiden, nicht ins alte Holz.' },
  { id: 'oregano', name: 'Oregano', kind: 'kraut', family: 'Lippenblütler', feeder: 'schwach', sun: ['voll'], plant: [4, 5], harvest: r(6, 9), spacing: [30, 30], pot: true, perennial: true,
    good: [...KOHL], bad: [] },
  { id: 'minze', name: 'Minze', kind: 'kraut', family: 'Lippenblütler', feeder: 'mittel', sun: ['halb', 'schatten', 'voll'], plant: [4, 5], harvest: r(5, 9), spacing: [40, 40], pot: true, perennial: true,
    good: [...KOHL, 'tomate'], bad: ['kamille'], tip: 'Wuchert stark: im Topf oder mit Wurzelsperre pflanzen.' },
  { id: 'melisse', name: 'Zitronenmelisse', kind: 'kraut', family: 'Lippenblütler', feeder: 'schwach', sun: ['voll', 'halb'], plant: [4, 5], harvest: r(5, 9), spacing: [40, 40], pot: true, perennial: true,
    good: ['tomate'], bad: [], tip: 'Sät sich selbst aus, Blütenstände rechtzeitig entfernen.' },
  { id: 'lavendel', name: 'Lavendel', kind: 'blume', family: 'Lippenblütler', feeder: 'schwach', sun: ['voll'], plant: [4, 5], harvest: [6, 7], spacing: [40, 40], pot: true, perennial: true,
    good: [...KOHL], bad: [], tip: 'Nach der Blüte und im Frühjahr zurückschneiden, nie ins alte Holz.' },
  { id: 'kamille', name: 'Echte Kamille', kind: 'kraut', family: 'Korbblütler', feeder: 'schwach', sun: ['voll'], sow: [3, 4, 9], harvest: [6, 7, 8], spacing: [25, 15],
    good: [...KOHL, 'zwiebel', 'porree'], bad: ['minze'], tip: 'Lichtkeimer: Samen nur andrücken, nicht mit Erde bedecken. Blüten bei Sonnenschein ernten.' },
  { id: 'ringelblume', name: 'Ringelblume', kind: 'blume', family: 'Korbblütler', feeder: 'schwach', sun: ['voll', 'halb'], sow: r(3, 6), harvest: r(6, 10), spacing: [30, 25],
    good: ['tomate', ...KOHL, 'kartoffel', 'karotte', 'zucchini', 'kuerbis'], bad: [], tip: 'Lockt Nützlinge an und verbessert den Boden gegen Fadenwürmer.' },
  { id: 'tagetes', name: 'Studentenblume (Tagetes)', kind: 'blume', family: 'Korbblütler', feeder: 'schwach', sun: ['voll'], pre: [3, 4], plant: [5], harvest: r(6, 10), spacing: [25, 25],
    good: ['tomate', 'kartoffel', 'erdbeere', ...KOHL], bad: [], tip: 'Hilft gegen Fadenwürmer im Boden, zieht aber Schnecken an.' },
  { id: 'kapuzinerkresse', name: 'Kapuzinerkresse', kind: 'blume', family: 'Kapuzinerkressengewächse', feeder: 'schwach', sun: ['voll', 'halb'], sow: [5], harvest: r(6, 10), spacing: [40, 30], pot: true,
    good: ['tomate', 'zucchini', 'kuerbis', ...KOHL, 'kartoffel', 'radieschen'], bad: [], tip: 'Lockt Blattläuse von anderen Pflanzen weg. Blüten und Blätter sind essbar.' },
  { id: 'borretsch', name: 'Borretsch', kind: 'kraut', family: 'Raublattgewächse', feeder: 'schwach', sun: ['voll', 'halb'], sow: r(4, 6), harvest: r(6, 9), spacing: [40, 30],
    good: ['gurke', 'zucchini', ...KOHL, 'erdbeere'], bad: [], tip: 'Bienenmagnet, sät sich selbst aus.' },
  { id: 'zuckermais', name: 'Zuckermais', kind: 'gemuese', family: 'Süßgräser', feeder: 'stark', sun: ['voll'], pre: [4], sow: [5], harvest: [8, 9], spacing: [60, 30],
    good: ['kuerbis', 'stangenbohne', 'buschbohne', 'gurke', 'zucchini', 'salat'], bad: ['sellerie', 'rote_ruebe'], tip: 'In Blöcken statt einer langen Reihe pflanzen, sonst schlechte Bestäubung.' },
  { id: 'erdbeere', name: 'Erdbeere', kind: 'obst', family: 'Rosengewächse', feeder: 'mittel', sun: ['voll'], plant: [7, 8, 9], harvest: [6, 7], spacing: [50, 30], pot: true, perennial: true,
    good: ['knoblauch', 'zwiebel', 'porree', 'schnittlauch', 'salat', 'spinat', 'borretsch', ...BOHNEN, 'thymian', 'tagetes', 'feldsalat'], bad: [...KOHL],
    tip: 'Alle 3–4 Jahre an neuer Stelle neu pflanzen. Mit Stroh unterlegen gegen Grauschimmel.' },
  { id: 'rhabarber', name: 'Rhabarber', kind: 'gemuese', family: 'Knöterichgewächse', feeder: 'stark', sun: ['voll', 'halb'], plant: [3, 4, 9, 10], harvest: [4, 5, 6], spacing: [100, 100], perennial: true,
    good: ['spinat', 'salat', ...KOHL, 'buschbohne'], bad: [], tip: 'Nach dem 24. Juni nicht mehr ernten. Im ersten Jahr nach der Pflanzung schonen.' }
];

export const PLANT_BY_ID: Record<string, Plant> = Object.fromEntries(PLANTS.map((p) => [p.id, p]));

export const FEEDER_LABEL: Record<Feeder, string> = { stark: 'Starkzehrer', mittel: 'Mittelzehrer', schwach: 'Schwachzehrer' };
export const SUN_LABEL: Record<Sun, string> = { voll: 'Sonnig (über 6 Std.)', halb: 'Halbschatten (3–6 Std.)', schatten: 'Schattig (unter 3 Std.)' };
export const KIND_LABEL: Record<PlantKind, string> = { gemuese: 'Gemüse', kraut: 'Kraut', blume: 'Blume', obst: 'Obst' };

const FAMILY_COLORS: Record<string, string> = {
  'Nachtschattengewächse': '#C94A3A', 'Kürbisgewächse': '#E0A030', 'Kreuzblütler': '#6C8FBF', 'Doldenblütler': '#E07B2E',
  'Hülsenfrüchtler': '#7FAF4A', 'Korbblütler': '#9BC46A', 'Baldriangewächse': '#5FA77A', 'Lauchgewächse': '#B38BC4',
  'Fuchsschwanzgewächse': '#A63D6B', 'Lippenblütler': '#4F9A8A', 'Kapuzinerkressengewächse': '#F28C28', 'Raublattgewächse': '#5C7FD6',
  'Süßgräser': '#D9C04A', 'Rosengewächse': '#E05A6A', 'Knöterichgewächse': '#B0475A'
};
export const familyColor = (f: string) => FAMILY_COLORS[f] ?? '#8A8A6A';
