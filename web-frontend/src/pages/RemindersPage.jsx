import { Bell, BellRing, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import { useStudy } from '../context/StudyContext.jsx';
import { formatTime12h, toLocalDateKey } from '../utils/date.js';
import { getSubjectColor } from '../utils/theme.js';

const QUICK_TIMES = ['07:00', '09:00', '16:00', '19:00', '21:00'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function RemindersPage() {
  const { snapshot, addReminder, toggleReminder, deleteReminder, showToast, theme } = useStudy();

  const [topic, setTopic] = useState('');
  const [subjectId, setSubjectId] = useState(snapshot.subjects[0]?.id ?? null);
  const [timeHHMM, setTimeHHMM] = useState('19:00');
  const [repeatMode, setRepeatMode] = useState('daily');
  const [daysOfWeek, setDaysOfWeek] = useState([1, 3, 5]);
  const [scheduledDate, setScheduledDate] = useState(toLocalDateKey());
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState(null);

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) {
      setStatus('This browser does not support desktop notifications.');
      return;
    }
    const perm =
      window.Notification.permission === 'granted'
        ? 'granted'
        : await window.Notification.requestPermission();
    if (perm === 'granted') {
      new window.Notification('StudyFlow: Test Alert', {
        body: 'Browser study reminders are active!',
      });
      showToast('StudyFlow: Test Alert', 'Browser notifications are active!');
      setStatus('Browser notifications enabled and test alert sent.');
    } else {
      setStatus('Notification permission denied in browser settings.');
    }
  };

  const handleCreate = () => {
    if (!topic.trim()) {
      setStatus('Please enter a study topic.');
      return;
    }
    if (!/^\d{1,2}:\d{2}$/.test(timeHHMM.trim())) {
      setStatus('Use HH:MM 24-hour format (e.g., 19:30).');
      return;
    }
    const [h, m] = timeHHMM.trim().split(':').map(Number);
    const normalized = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    addReminder({
      topic,
      subjectId,
      timeHHMM: normalized,
      repeatMode,
      daysOfWeek: repeatMode === 'custom' ? daysOfWeek : [],
      scheduledDate: repeatMode === 'once' ? scheduledDate : null,
      notes,
    });
    setTopic('');
    setNotes('');
    setStatus(`Reminder set for ${formatTime12h(normalized)}.`);
  };

  return (
    <>
      <h1 style={{ margin: 0, fontSize: 26 }}>Study Reminders</h1>

      <div className="card">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BellRing size={20} color="var(--accent)" />
            <div>
              <strong>Browser & Cross-Device Reminders</strong>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Alerts trigger in-browser while open and sync to your mobile app.
              </div>
            </div>
          </div>
          <button className="btn btn-soft" onClick={handleEnableNotifications}>
            Enable & Test Alert
          </button>
        </div>
        {status && (
          <div
            style={{
              padding: 10,
              borderRadius: 10,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              fontSize: 13,
            }}>
            {status}
          </div>
        )}
      </div>

      <div className="card">
        <strong>Schedule Study Time & Topic</strong>
        <input
          className="input"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Topic you are going to study (e.g., Data Structures - Graphs)"
        />
        <div className="chips">
          {snapshot.subjects.map((s) => (
            <button
              key={s.id}
              className={`chip ${s.id === subjectId ? 'active' : ''}`}
              onClick={() => setSubjectId(s.id)}>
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

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="input"
            type="time"
            style={{ width: 140 }}
            value={timeHHMM}
            onChange={(e) => setTimeHHMM(e.target.value)}
          />
          {QUICK_TIMES.map((qt) => (
            <button
              key={qt}
              className={`chip ${timeHHMM === qt ? 'active' : ''}`}
              onClick={() => setTimeHHMM(qt)}>
              {formatTime12h(qt)}
            </button>
          ))}
        </div>

        <div className="chips">
          {['daily', 'weekdays', 'custom', 'once'].map((mode) => (
            <button
              key={mode}
              className={`chip ${repeatMode === mode ? 'active' : ''}`}
              style={{ textTransform: 'capitalize' }}
              onClick={() => setRepeatMode(mode)}>
              {mode}
            </button>
          ))}
        </div>

        {repeatMode === 'custom' && (
          <div className="chips">
            {WEEKDAYS.map((day, idx) => (
              <button
                key={day}
                className={`chip ${daysOfWeek.includes(idx) ? 'active' : ''}`}
                onClick={() =>
                  setDaysOfWeek((prev) =>
                    prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort()
                  )
                }>
                {day}
              </button>
            ))}
          </div>
        )}

        {repeatMode === 'once' && (
          <input
            className="input"
            type="date"
            style={{ maxWidth: 200 }}
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
          />
        )}

        <input
          className="input"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional notes..."
        />

        <button className="btn btn-primary" onClick={handleCreate}>
          <Plus size={17} /> Create Reminder
        </button>
      </div>

      <div className="card">
        <strong>Your Reminders ({snapshot.reminders.length})</strong>
        {snapshot.reminders.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No reminders scheduled yet.</div>
        ) : (
          snapshot.reminders.map((r) => {
            const subj = snapshot.subjects.find((x) => x.id === r.subjectId);
            return (
              <div key={r.id} className="list-item" style={{ opacity: r.enabled ? 1 : 0.6 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Bell
                      size={15}
                      color={subj ? getSubjectColor(subj, snapshot.subjects, theme) : 'var(--accent)'}
                    />
                    <strong style={{ color: 'var(--accent)' }}>{formatTime12h(r.timeHHMM)}</strong>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>• {r.repeatMode}</span>
                  </div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>{r.topic}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {subj?.name ?? 'General'}
                    {r.notes ? ` — ${r.notes}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={() => toggleReminder(r.id)}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                  <button className="btn btn-outline" style={{ padding: 6 }} onClick={() => deleteReminder(r.id)}>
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
