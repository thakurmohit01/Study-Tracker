import { BookOpen, CalendarPlus, CheckCircle2, Circle, Play, Plus, Save, Star, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useStudy } from '../context/StudyContext.jsx';
import { addDaysToDateKey, formatReadableDate, toLocalDateKey } from '../utils/date.js';
import { getSubjectColor } from '../utils/theme.js';

const MOODS = [
  { key: 'focused', label: 'Deep Focus' },
  { key: 'good', label: 'Good Flow' },
  { key: 'tired', label: 'Tired' },
  { key: 'struggled', label: 'Tough Day' },
];

export function JournalPage({ onOpenTimer }) {
  const {
    snapshot,
    saveDailyLog,
    addPlanItem,
    togglePlanItem,
    deletePlanItem,
    setActiveSubjectId,
    setActiveTopic,
    theme,
  } = useStudy();

  const todayKey = toLocalDateKey();
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const [tab, setTab] = useState('learned');

  const [logDateKey, setLogDateKey] = useState(todayKey);
  const existing = snapshot.dailyLogs.find((l) => l.dateKey === logDateKey);
  const [whatILearned, setWhatILearned] = useState('');
  const [takeaways, setTakeaways] = useState([]);
  const [newTakeaway, setNewTakeaway] = useState('');
  const [mood, setMood] = useState('good');
  const [focusRating, setFocusRating] = useState(4);
  const [savedMsg, setSavedMsg] = useState(null);

  useEffect(() => {
    setWhatILearned(existing?.whatILearned ?? '');
    setTakeaways(existing?.keyTakeaways ?? []);
    setMood(existing?.mood ?? 'good');
    setFocusRating(existing?.focusRating ?? 4);
    setSavedMsg(null);
  }, [logDateKey, existing]);

  const [planDateKey, setPlanDateKey] = useState(tomorrowKey);
  const [planTitle, setPlanTitle] = useState('');
  const [planSubjectId, setPlanSubjectId] = useState(snapshot.subjects[0]?.id ?? null);
  const [plannedMinutes, setPlannedMinutes] = useState(45);
  const [priority, setPriority] = useState('medium');

  const itemsForDate = snapshot.planItems.filter((p) => p.targetDate === planDateKey);

  return (
    <>
      <h1 style={{ margin: 0, fontSize: 26 }}>Journal & Next-Day Plan</h1>

      <div
        style={{
          display: 'flex',
          gap: 8,
          background: 'var(--card)',
          padding: 4,
          borderRadius: 14,
          border: '1px solid var(--border)',
        }}>
        <button
          className="btn"
          style={{
            flex: 1,
            background: tab === 'learned' ? 'var(--accent-soft)' : 'transparent',
            color: tab === 'learned' ? 'var(--accent)' : 'var(--text-muted)',
          }}
          onClick={() => setTab('learned')}>
          <BookOpen size={16} /> What I Learned
        </button>
        <button
          className="btn"
          style={{
            flex: 1,
            background: tab === 'plan' ? 'var(--accent-soft)' : 'transparent',
            color: tab === 'plan' ? 'var(--accent)' : 'var(--text-muted)',
          }}
          onClick={() => setTab('plan')}>
          <CalendarPlus size={16} /> Next-Day Plan ({itemsForDate.length})
        </button>
      </div>

      {tab === 'learned' ? (
        <>
          <div className="card">
            <div className="row-between">
              <strong>Daily Study Reflection</strong>
              <div className="chips">
                {[yesterdayKey, todayKey].map((dk) => (
                  <button
                    key={dk}
                    className={`chip ${logDateKey === dk ? 'active' : ''}`}
                    onClick={() => setLogDateKey(dk)}>
                    {formatReadableDate(dk)}
                  </button>
                ))}
              </div>
            </div>

            <div className="chips">
              {MOODS.map((m) => (
                <button
                  key={m.key}
                  className={`chip ${mood === m.key ? 'active' : ''}`}
                  onClick={() => setMood(m.key)}>
                  {m.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>Focus:</span>
              {[1, 2, 3, 4, 5].map((r) => (
                <button
                  key={r}
                  onClick={() => setFocusRating(r)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>
                  <Star
                    size={22}
                    color={r <= focusRating ? 'var(--streak)' : 'var(--border)'}
                    fill={r <= focusRating ? 'var(--streak)' : 'none'}
                  />
                </button>
              ))}
            </div>

            <textarea
              className="textarea"
              rows={5}
              value={whatILearned}
              onChange={(e) => setWhatILearned(e.target.value)}
              placeholder="Write what you learned whole day, concepts solved, and topics to review..."
            />

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                value={newTakeaway}
                onChange={(e) => setNewTakeaway(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newTakeaway.trim()) {
                    setTakeaways((p) => [...p, newTakeaway.trim()]);
                    setNewTakeaway('');
                  }
                }}
                placeholder="Add a key takeaway..."
              />
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (!newTakeaway.trim()) return;
                  setTakeaways((p) => [...p, newTakeaway.trim()]);
                  setNewTakeaway('');
                }}>
                <Plus size={16} />
              </button>
            </div>

            {takeaways.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {takeaways.map((t, i) => (
                  <div key={`${t}-${i}`} className="list-item" style={{ padding: '8px 12px' }}>
                    <span>• {t}</span>
                    <button
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                      onClick={() => setTakeaways((p) => p.filter((_, idx) => idx !== i))}>
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {savedMsg && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: 'var(--success-soft)',
                  color: 'var(--success)',
                  fontSize: 13,
                }}>
                {savedMsg}
              </div>
            )}

            <button
              className="btn btn-primary"
              onClick={() => {
                saveDailyLog({
                  dateKey: logDateKey,
                  whatILearned,
                  keyTakeaways: takeaways,
                  mood,
                  focusRating,
                });
                setSavedMsg(`Saved reflection for ${formatReadableDate(logDateKey)}!`);
              }}>
              <Save size={16} /> Save Daily Reflection
            </button>
          </div>

          <div className="card">
            <strong>Past Reflections</strong>
            {snapshot.dailyLogs.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No reflections yet.</div>
            ) : (
              snapshot.dailyLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="list-item"
                  style={{ cursor: 'pointer', alignItems: 'flex-start', flexDirection: 'column' }}
                  onClick={() => setLogDateKey(log.dateKey)}>
                  <div className="row-between" style={{ width: '100%' }}>
                    <strong style={{ color: 'var(--accent)' }}>
                      {formatReadableDate(log.dateKey)} ({log.dateKey})
                    </strong>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      ★ {log.focusRating}/5 • {log.mood}
                    </span>
                  </div>
                  <div style={{ fontSize: 13 }}>{log.whatILearned}</div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="card">
            <div className="row-between">
              <strong>Next-Day Study Planner</strong>
              <div className="chips">
                {[todayKey, tomorrowKey].map((dk) => (
                  <button
                    key={dk}
                    className={`chip ${planDateKey === dk ? 'active' : ''}`}
                    onClick={() => setPlanDateKey(dk)}>
                    {formatReadableDate(dk)}
                  </button>
                ))}
              </div>
            </div>

            <input
              className="input"
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              placeholder={`Add topic for ${formatReadableDate(planDateKey)}...`}
            />

            <div className="chips">
              {snapshot.subjects.map((s) => (
                <button
                  key={s.id}
                  className={`chip ${s.id === planSubjectId ? 'active' : ''}`}
                  onClick={() => setPlanSubjectId(s.id)}>
                  <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: getSubjectColor(s, snapshot.subjects, theme),
                  }}
                />
                  {s.name}
                </button>
              ))}
            </div>

            <div className="row-between">
              <div className="chips">
                {[15, 30, 45, 60, 90].map((m) => (
                  <button
                    key={m}
                    className={`chip ${plannedMinutes === m ? 'active' : ''}`}
                    onClick={() => setPlannedMinutes(m)}>
                    {m}m
                  </button>
                ))}
              </div>
              <div className="chips">
                {['low', 'medium', 'high'].map((p) => (
                  <button
                    key={p}
                    className={`chip ${priority === p ? 'active' : ''}`}
                    style={{ textTransform: 'capitalize' }}
                    onClick={() => setPriority(p)}>
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <button
              className="btn btn-primary"
              onClick={() => {
                if (!planTitle.trim()) return;
                addPlanItem({
                  targetDate: planDateKey,
                  title: planTitle,
                  subjectId: planSubjectId,
                  plannedMinutes,
                  priority,
                });
                setPlanTitle('');
              }}>
              <Plus size={16} /> Add to {formatReadableDate(planDateKey)}’s Plan
            </button>
          </div>

          <div className="card">
            <strong>
              {formatReadableDate(planDateKey)}’s Checklist (
              {itemsForDate.filter((i) => i.completed).length}/{itemsForDate.length})
            </strong>
            {itemsForDate.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                No tasks planned for {formatReadableDate(planDateKey)}.
              </div>
            ) : (
              itemsForDate.map((item) => {
                const subj = snapshot.subjects.find((s) => s.id === item.subjectId);
                return (
                  <div key={item.id} className="list-item">
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', flex: 1 }}
                      onClick={() => togglePlanItem(item.id)}>
                      {item.completed ? (
                        <CheckCircle2 size={20} color="var(--success)" />
                      ) : (
                        <Circle size={20} color="var(--text-muted)" />
                      )}
                      <div>
                        <div
                          style={{
                            fontWeight: 700,
                            textDecoration: item.completed ? 'line-through' : 'none',
                            color: item.completed ? 'var(--text-muted)' : 'var(--text)',
                          }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {subj?.name ?? 'General'} • {item.plannedMinutes}m • {item.priority}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className="btn btn-soft"
                        style={{ padding: 7 }}
                        title="Start timer for this topic"
                        onClick={() => {
                          setActiveSubjectId(item.subjectId);
                          setActiveTopic(item.title);
                          onOpenTimer();
                        }}>
                        <Play size={14} />
                      </button>
                      <button
                        className="btn btn-outline"
                        style={{ padding: 7 }}
                        onClick={() => deletePlanItem(item.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </>
  );
}
