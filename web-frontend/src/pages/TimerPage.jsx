import { Check, Pause, Play, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import { useStudy } from '../context/StudyContext.jsx';
import { formatDurationCompact, formatReadableDate, formatTimerClock, toLocalDateKey } from '../utils/date.js';
import {
  CLASSIC_SUBJECT_SWATCHES,
  NORD_SUBJECT_SWATCHES,
  getNextNewSubjectColor,
  getSubjectColor,
} from '../utils/theme.js';

const POMODORO_PRESETS = [15, 25, 45, 60];

export function TimerPage() {
  const {
    snapshot,
    timerMode,
    setTimerMode,
    pomodoroMinutes,
    setPomodoroMinutes,
    timerStatus,
    elapsedSeconds,
    activeSubjectId,
    setActiveSubjectId,
    activeTopic,
    setActiveTopic,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    finishTimerSession,
    addManualSession,
    deleteSession,
    addSubject,
    theme,
  } = useStudy();

  const swatches = theme === 'nord-forest' ? NORD_SUBJECT_SWATCHES : CLASSIC_SUBJECT_SWATCHES;

  const [notes, setNotes] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [manualTopic, setManualTopic] = useState('');
  const [manualMinutes, setManualMinutes] = useState('45');
  const [manualNotes, setManualNotes] = useState('');

  const [showAddSubj, setShowAddSubj] = useState(false);
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjColor, setNewSubjColor] = useState(() =>
    getNextNewSubjectColor(snapshot.subjects, theme)
  );

  const activeSubject = snapshot.subjects.find((s) => s.id === activeSubjectId);
  const targetSec = pomodoroMinutes * 60;
  const remainingSec = Math.max(0, targetSec - elapsedSeconds);
  const progress =
    timerMode === 'pomodoro'
      ? Math.min(1, elapsedSeconds / Math.max(1, targetSec))
      : (elapsedSeconds % 3600) / 3600;

  const displayClock =
    timerMode === 'pomodoro' && timerStatus !== 'idle'
      ? formatTimerClock(remainingSec)
      : timerMode === 'pomodoro'
        ? formatTimerClock(targetSec)
        : formatTimerClock(elapsedSeconds);

  const radius = 98;
  const circumference = 2 * Math.PI * radius;

  return (
    <>
      <h1 style={{ margin: 0, fontSize: 26 }}>Study Timer</h1>

      <div className="card">
        <div style={{ display: 'flex', gap: 8, background: 'var(--card-muted)', padding: 4, borderRadius: 12 }}>
          <button
            className="btn"
            style={{
              flex: 1,
              background: timerMode === 'stopwatch' ? 'var(--card)' : 'transparent',
              color: timerMode === 'stopwatch' ? 'var(--accent)' : 'var(--text-muted)',
            }}
            onClick={() => timerStatus === 'idle' && setTimerMode('stopwatch')}>
            Stopwatch
          </button>
          <button
            className="btn"
            style={{
              flex: 1,
              background: timerMode === 'pomodoro' ? 'var(--card)' : 'transparent',
              color: timerMode === 'pomodoro' ? 'var(--accent)' : 'var(--text-muted)',
            }}
            onClick={() => timerStatus === 'idle' && setTimerMode('pomodoro')}>
            Pomodoro
          </button>
        </div>

        {timerMode === 'pomodoro' && (
          <div className="chips" style={{ justifyContent: 'center' }}>
            {POMODORO_PRESETS.map((m) => (
              <button
                key={m}
                className={`chip ${pomodoroMinutes === m ? 'active' : ''}`}
                onClick={() => timerStatus === 'idle' && setPomodoroMinutes(m)}>
                {m}m
              </button>
            ))}
          </div>
        )}

        <div>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <strong style={{ fontSize: 13, color: 'var(--text-muted)' }}>SUBJECT</strong>
            <button
              className="btn btn-soft"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => {
                setShowAddSubj((v) => {
                  const next = !v;
                  if (next) {
                    setNewSubjColor(getNextNewSubjectColor(snapshot.subjects, theme));
                  }
                  return next;
                });
              }}>
              {showAddSubj ? 'Cancel' : '+ Add Subject'}
            </button>
          </div>
          <div className="chips">
            {snapshot.subjects.map((s) => (
              <button
                key={s.id}
                className={`chip ${s.id === activeSubjectId ? 'active' : ''}`}
                onClick={() => setActiveSubjectId(s.id)}>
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

          {showAddSubj && (
            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 180 }}
                value={newSubjName}
                onChange={(e) => setNewSubjName(e.target.value)}
                placeholder="New subject name..."
              />
              {swatches.map((c) => (
                <button
                  key={c}
                  onClick={() => setNewSubjColor(c)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    border: newSubjColor === c ? '3px solid var(--text)' : 'none',
                    background: c,
                    cursor: 'pointer',
                  }}
                />
              ))}
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (!newSubjName.trim()) return;
                  addSubject(newSubjName, newSubjColor, 60);
                  setNewSubjName('');
                  setShowAddSubj(false);
                }}>
                Add
              </button>
            </div>
          )}
        </div>

        <input
          className="input"
          value={activeTopic}
          onChange={(e) => setActiveTopic(e.target.value)}
          placeholder="Topic you are studying (e.g., Binary Trees, Chapter 4)..."
        />

        <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0' }}>
          <svg width={224} height={224}>
            <circle cx={112} cy={112} r={radius} stroke="var(--border)" strokeWidth={14} fill="none" />
            <circle
              className="ring-progress"
              cx={112}
              cy={112}
              r={radius}
              stroke="var(--accent)"
              strokeWidth={14}
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={circumference * (1 - progress)}
              strokeLinecap="round"
              transform="rotate(-90 112 112)"
            />
            <text x="50%" y="48%" textAnchor="middle" fill="var(--text)" fontSize="38" fontWeight="800">
              {displayClock}
            </text>
            <text x="50%" y="61%" textAnchor="middle" fill="var(--text-muted)" fontSize="12">
              {timerStatus === 'running'
                ? 'Focus in progress'
                : timerStatus === 'paused'
                  ? `Paused (${formatDurationCompact(elapsedSeconds)})`
                  : timerMode === 'pomodoro'
                    ? `${pomodoroMinutes}m Pomodoro`
                    : 'Ready to track'}
            </text>
          </svg>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          {timerStatus === 'idle' && (
            <button className="btn btn-primary" onClick={startTimer}>
              <Play size={17} /> Start Study Session
            </button>
          )}
          {timerStatus === 'running' && (
            <>
              <button className="btn btn-outline" onClick={pauseTimer}>
                <Pause size={17} /> Pause
              </button>
              <button
                className="btn btn-success"
                onClick={() => {
                  finishTimerSession(notes);
                  setNotes('');
                }}>
                <Save size={17} /> Finish & Save
              </button>
            </>
          )}
          {timerStatus === 'paused' && (
            <>
              <button className="btn btn-primary" onClick={resumeTimer}>
                <Play size={17} /> Resume
              </button>
              <button
                className="btn btn-success"
                onClick={() => {
                  finishTimerSession(notes);
                  setNotes('');
                }}>
                <Save size={17} /> Save
              </button>
              <button className="btn btn-outline" onClick={resetTimer}>
                <RotateCcw size={17} /> Reset
              </button>
            </>
          )}
        </div>

        {timerStatus !== 'idle' && (
          <input
            className="input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional session notes..."
          />
        )}
      </div>

      <div className="card">
        <div className="row-between">
          <div>
            <strong>Log Past Study Time</strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Studied offline? Add minutes manually.
            </div>
          </div>
          <button className="btn btn-soft" onClick={() => setShowManual((v) => !v)}>
            <Plus size={15} /> {showManual ? 'Close' : 'Add Log'}
          </button>
        </div>

        {showManual && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="input"
              value={manualTopic}
              onChange={(e) => setManualTopic(e.target.value)}
              placeholder="Topic studied"
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                className="input"
                type="number"
                style={{ width: 120 }}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                placeholder="Minutes"
              />
              <input
                className="input"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Notes (optional)"
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={() => {
                const mins = Number(manualMinutes);
                if (!mins || mins <= 0) return;
                addManualSession({
                  subjectId: activeSubjectId,
                  topic: manualTopic.trim() || activeSubject?.name || 'Study Session',
                  durationMinutes: mins,
                  dateKey: toLocalDateKey(),
                  notes: manualNotes,
                });
                setManualTopic('');
                setManualMinutes('45');
                setManualNotes('');
                setShowManual(false);
              }}>
              <Check size={16} /> Save Manual Log
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <strong>Recent Study Sessions ({snapshot.sessions.length})</strong>
        {snapshot.sessions.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            No sessions logged yet. Start the timer above!
          </div>
        ) : (
          snapshot.sessions.slice(0, 15).map((s) => {
            const subj = snapshot.subjects.find((x) => x.id === s.subjectId);
            return (
              <div key={s.id} className="list-item">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <span
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: '50%',
                        background: subj ? getSubjectColor(subj, snapshot.subjects, theme) : 'var(--text-muted)',
                      }}
                    />
                    {s.topic}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {subj?.name ?? 'General'} • {formatReadableDate(s.dateKey)} • {s.mode}
                  </div>
                  {s.notes && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      {s.notes}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <strong style={{ color: 'var(--accent)' }}>
                    {formatDurationCompact(s.durationSeconds)}
                  </strong>
                  <button className="btn btn-outline" style={{ padding: 6 }} onClick={() => deleteSession(s.id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
