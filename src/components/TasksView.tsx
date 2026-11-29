import { toggleDone, type State } from '../store';
import { tasksForMonth, type Task } from '../logic/garden';
import { MONTH_NAMES } from '../data/monthly';

interface Props { state: State; onShow: (objectId: string, suggest?: boolean) => void }
const GROUPS: { id: Task['group']; label: string }[] = [{ id: 'baum', label: 'Obstbäume und Sträucher' }, { id: 'beet', label: 'Beete und Töpfe' }, { id: 'allgemein', label: 'Allgemein' }];

function Month({ state, month, year, title, onShow }: Props & { month: number; year: number; title: string }) {
  const tasks = tasksForMonth(state, month, year);
  const open = tasks.filter((t) => !state.done[t.id]).length;
  return (
    <div className="card">
      <div className="row between"><h2 style={{ fontSize: 20 }}>{title}</h2><span className={`tag ${open ? 'todo' : 'good'}`}>{open ? `${open} offen` : 'alles erledigt'}</span></div>
      {GROUPS.map((g) => {
        const list = tasks.filter((t) => t.group === g.id).sort((a, b) => Number(!!state.done[a.id]) - Number(!!state.done[b.id]));
        if (!list.length) return null;
        return <div key={g.id}>
          <div className="section-title">{g.label}</div>
          <div className="list">
            {list.map((t) => { const done = !!state.done[t.id]; return (
              <div key={t.id} className="list-item">
                {t.action === 'suggest' ? <span className="check" aria-hidden="true" style={{ borderStyle: 'dashed' }} />
                  : <button className="check" aria-pressed={done} aria-label={done ? 'Als offen markieren' : 'Als erledigt markieren'} onClick={() => toggleDone(t.id)}>{done && '✓'}</button>}
                <div className="grow">
                  <div className={done ? 'done-text' : ''} style={{ fontWeight: 600 }}>{t.title}</div>
                  {!done && <div className="small muted" style={{ lineHeight: 1.45 }}>{t.detail}</div>}
                  {t.objectId && !done && <button className="linkbtn" onClick={() => onShow(t.objectId!, t.action === 'suggest')}>{t.action === 'suggest' ? 'Vorschläge ansehen' : 'Auf der Karte zeigen'}</button>}
                </div>
              </div>); })}
          </div>
        </div>;
      })}
    </div>
  );
}

export function TasksView({ state, onShow }: Props) {
  const now = new Date();
  const m = now.getMonth() + 1, y = now.getFullYear();
  const nm = (m % 12) + 1, ny = m === 12 ? y + 1 : y;
  return (
    <div className="scroll">
      <h1 style={{ fontSize: 26 }}>Aufgaben</h1>
      {state.objects.length === 0 && <div className="note info">Lege auf der Karte Beete und Obstbäume an, dann erscheinen hier die passenden Arbeiten.</div>}
      <Month state={state} onShow={onShow} month={m} year={y} title={`${MONTH_NAMES[m - 1]} ${y}`} />
      <Month state={state} onShow={onShow} month={nm} year={ny} title={`Vorschau: ${MONTH_NAMES[nm - 1]}`} />
    </div>
  );
}
