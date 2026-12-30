import { useState } from 'react';
import {
  actionPlanText, CATEGORIES, loadDone, saveDone, TASKS, tasksFor, type CategoryId,
} from '@/tools/cross-enrollment-pathway-planner/readiness.ts';
import { Cite, CopyButton, Filters } from './cross-enrollment-pathway-planner-parts';

export function ReadinessChecklist() {
  const [category, setCategory] = useState<CategoryId>('all');
  const [done, setDone] = useState<string[]>(() => loadDone());
  const update = (next: string[]) => { setDone(next); saveDone(next); };
  const toggle = (id: string) => { update(done.includes(id) ? done.filter((item) => item !== id) : [...done, id]); };

  return (
    <div>
      <h2>2027 Readiness Checklist</h2>
      <p>Ticks are saved in this browser only.</p>
      <label className="usa-label" htmlFor="planner-progress">{done.length} of {TASKS.length} done</label>
      <progress id="planner-progress" className="planner-progress" max={TASKS.length} value={done.length} data-testid="progress-planner" />
      <Filters<CategoryId> label="Categories" options={CATEGORIES} value={category} onChange={setCategory} />
      <ul className="planner-tasks">
        {tasksFor(category).map((task) => (
          <li key={task.id}>
            <div className="usa-checkbox">
              <input id={`task-${task.id}`} type="checkbox" className="usa-checkbox__input" checked={done.includes(task.id)} onChange={() => { toggle(task.id); }} />
              <label className="usa-checkbox__label" htmlFor={`task-${task.id}`}><strong>{task.when}.</strong> {task.text}</label>
            </div>
            {task.source && <p className="planner-hint"><Cite source={task.source} /></p>}
          </li>
        ))}
      </ul>
      <button type="button" className="usa-button usa-button--outline" onClick={() => { update([]); }} data-testid="button-planner-reset">Reset</button>
      <CopyButton label="Copy Action Plan" text={actionPlanText(done)} testId="button-planner-copy-plan" />
    </div>
  );
}
