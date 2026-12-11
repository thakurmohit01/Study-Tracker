import { Bell, BookOpen, CalendarCheck2, Clock, Flame, Play, Sparkles, TrendingUp } from 'lucide-react';
import React, { useMemo } from 'react';

import { LetterAvatar } from '../components/LetterAvatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStudy } from '../context/StudyContext.jsx';
import {
  addDaysToDateKey,
  calculateStreakDays,
  formatDurationCompact,
  formatShortWeekday,
  formatTime12h,
  formatTimerClock,
  getLastNDaysKeys,
  toLocalDateKey,
} from '../utils/date.js';

export function DashboardPage({ onNavigate }) {
  const { user: authUser } = useAuth();
  const { snapshot, timerStatus, elapsedSeconds, activeTopic, theme } = useStudy();
  const greetingName = authUser?.fullName?.trim() || authUser?.username?.trim() || '';

  const todayKey = toLocalDateKey();
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const stats = useMemo(() => {
    const secondsByDate = {};
    for (const s of snapshot.sessions) {
      secondsByDate[s.dateKey] = (secondsByDate[s.dateKey] ?? 0) + s.durationSeconds;
    }
    const todaySec = secondsByDate[todayKey] ?? 0;
    const last7 = getLastNDaysKeys(7, todayKey);
    const weekSec = last7.reduce((sum, k) => sum + (secondsByDate[k] ?? 0), 0);
    const streak = calculateStreakDays(secondsByDate, todayKey);
    const totalSec = snapshot.sessions.reduce((sum, s) => sum + s.durationSeconds, 0);
    return { secondsByDate, todaySec, weekSec, streak, totalSec };
  }, [snapshot.sessions, todayKey]);

  const targetSec = Math.max(60, snapshot.dailyTargetMinutes * 60);
  const progress = Math.min(1, stats.todaySec / targetSec);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const last7 = getLastNDaysKeys(7, todayKey);
  const maxWeekSec = Math.max(targetSec, ...last7.map((d) => stats.secondsByDate[d] ?? 0));
  const last28 = getLastNDaysKeys(28, todayKey);

  const todayLog = snapshot.dailyLogs.find((l) => l.dateKey === todayKey);
  const tomorrowPlans = snapshot.planItems.filter((p) => p.targetDate === tomorrowKey);
  const activeReminders = snapshot.reminders.filter((r) => r.enabled).slice(0, 4);

  const subjectTotals = useMemo(() => {
    const map = new Map();
    for (const s of snapshot.sessions) {
      const key = s.subjectId ?? 'other';
      map.set(key, (map.get(key) ?? 0) + s.durationSeconds);
    }
    return Array.from(map.entries())
      .map(([id, sec]) => {
        const subj = snapshot.subjects.find((x) => x.id === id);
        return {
          id,
          name: subj?.name ?? 'Other',
          color: subj?.color ?? 'var(--text-muted)',
          sec,
        };
      })
      .sort((a, b) => b.sec - a.sec);
  }, [snapshot.sessions, snapshot.subjects]);

  return (
    <>
      <div className="row-between">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <LetterAvatar name={authUser?.fullName || authUser?.username} size="md" />
          <div>
            <h1 style={{ margin: 0, fontSize: 24 }}>
              {greetingName ? `Welcome back, ${greetingName.split(/\s+/)[0]}` : 'Dashboard'}
            </h1>
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              {new Date().toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </div>
          </div>
        </div>
      </div>

      {timerStatus !== 'idle' && (
        <div
          className="card"
          style={{
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            cursor: 'pointer',
          }}
          onClick={() => onNavigate('timer')}>
          <div className="row-between">
            <div>
              <strong>
                {timerStatus === 'running' ? 'Studying now' : 'Paused'}:{' '}
                {activeTopic.trim() || 'Focus Session'}
              </strong>
              <div style={{ fontSize: 12, opacity: 0.85 }}>Click to open timer & save</div>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
              {formatTimerClock(elapsedSeconds)}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <svg width={136} height={136}>
            <circle cx={68} cy={68} r={radius} stroke="var(--card-muted)" strokeWidth={12} fill="none" />
            <circle
              className="ring-progress"
              cx={68}
              cy={68}
              r={radius}
              stroke="var(--accent)"
              strokeWidth={12}
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              transform="rotate(-90 68 68)"
            />
            <text
              x="50%"
              y="48%"
              textAnchor="middle"
              fill="var(--ring-pct-color)"
              fontSize="22"
              fontWeight="800">
              {Math.round(progress * 100)}%
            </text>
            <text x="50%" y="64%" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
              daily goal
            </text>
          </svg>

          <div style={{ flex: 1, minWidth: 220 }}>
            <h2 style={{ margin: '0 0 4px', fontSize: 22 }}>
              {formatDurationCompact(stats.todaySec)} studied today
            </h2>
            <div style={{ color: 'var(--gold)', fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
              Daily target: {formatDurationCompact(targetSec)}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={() => onNavigate('timer')}>
                <Play size={15} /> Start Studying
              </button>
              <button className="btn btn-soft" onClick={() => onNavigate('reminders')}>
                <Bell size={15} /> Add Reminder
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid-4">
        <div className="card">
          <Flame size={20} color="var(--streak)" />
          <div style={{ fontSize: 22, fontWeight: 800 }}>{stats.streak}d</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Study Streak</div>
        </div>
        <div className="card">
          <TrendingUp size={20} color="var(--accent)" />
          <div style={{ fontSize: 22, fontWeight: 800 }}>{formatDurationCompact(stats.weekSec)}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>This Week</div>
        </div>
        <div className="card">
          <Sparkles size={20} color="var(--success)" />
          <div style={{ fontSize: 22, fontWeight: 800 }}>{formatDurationCompact(stats.totalSec)}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>All-Time Total</div>
        </div>
        <div className="card">
          <Clock size={20} color="var(--text)" />
          <div style={{ fontSize: 22, fontWeight: 800 }}>{snapshot.sessions.length}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Sessions Logged</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('journal')}>
          <div className="row-between">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookOpen size={17} color="var(--accent)" /> What I Learned Today
            </strong>
            <span style={{ color: 'var(--accent)', fontSize: 13, fontWeight: 600 }}>Edit</span>
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.5 }}>
            {todayLog?.whatILearned?.trim() ||
              'No reflection saved yet today. Click to summarize what you learned!'}
          </div>
        </div>

        <div className="card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('journal')}>
          <div className="row-between">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarCheck2 size={17} color="var(--success)" /> Next-Day Plan
            </strong>
            <span style={{ color: 'var(--accent)', fontSize: 13, fontWeight: 600 }}>
              {tomorrowPlans.length} tasks
            </span>
          </div>
          {tomorrowPlans.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              Plan tomorrow’s topics & time blocks to stay ahead.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
              {tomorrowPlans.slice(0, 3).map((item) => (
                <div key={item.id}>
                  • {item.title} ({item.plannedMinutes}m)
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeReminders.length > 0 && (
        <div className="card">
          <div className="row-between">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={17} color="var(--accent)" /> Upcoming Study Reminders
            </strong>
            <button className="btn btn-soft" onClick={() => onNavigate('reminders')}>
              Manage
            </button>
          </div>
          <div className="chips">
            {activeReminders.map((r) => (
              <div key={r.id} className="reminder-chip">
                <strong style={{ color: 'var(--accent)' }}>{formatTime12h(r.timeHHMM)}</strong>
                <span>{r.topic}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="row-between">
          <strong>Last 7 Days</strong>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Goal: {formatDurationCompact(targetSec)}/day
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 140 }}>
          {last7.map((d) => {
            const sec = stats.secondsByDate[d] ?? 0;
            const pct = sec > 0 ? Math.max(8, Math.round((sec / maxWeekSec) * 100)) : 0;
            return (
              <div
                key={d}
                style={{
                  flex: 1,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 6,
                }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {sec > 0 ? formatDurationCompact(sec) : '—'}
                </span>
                <div
                  style={{
                    width: '100%',
                    maxWidth: 34,
                    flex: 1,
                    background: 'var(--card-muted)',
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'flex-end',
                    overflow: 'hidden',
                  }}>
                  {sec > 0 && (
                    <div
                      style={{
                        width: '100%',
                        height: `${pct}%`,
                        borderRadius: 8,
                        background: 'var(--chart-bar-fill)',
                      }}
                    />
                  )}
                </div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: 'var(--text-muted)',
                  }}>
                  {formatShortWeekday(d)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="row-between">
            <strong>28-Day Consistency</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Green = Goal Met</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
            {last28.map((d) => {
              const sec = stats.secondsByDate[d] ?? 0;
              const ratio = sec / targetSec;
              const bg =
                sec <= 0
                  ? 'var(--card-muted)'
                  : theme === 'gruvbox'
                    ? ratio < 0.35
                      ? '#504945'
                      : ratio < 0.7
                        ? '#D65D0E'
                        : ratio < 1
                          ? 'var(--accent)'
                          : 'var(--success)'
                    : ratio < 0.35
                      ? '#DDD9FA'
                      : ratio < 0.7
                        ? '#A5A0F5'
                        : ratio < 1
                          ? 'var(--accent)'
                          : 'var(--success)';
              return (
                <div
                  key={d}
                  title={`${d}: ${formatDurationCompact(sec)}`}
                  style={{
                    aspectRatio: '1',
                    maxHeight: 28,
                    borderRadius: 6,
                    background: bg,
                    border: '1px solid var(--border)',
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="row-between">
            <strong>Time by Subject</strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {formatDurationCompact(stats.totalSec)}
            </span>
          </div>
          {subjectTotals.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              Log a session to see subject analytics.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {subjectTotals.map((row) => {
                const pct = stats.totalSec > 0 ? Math.round((row.sec / stats.totalSec) * 100) : 0;
                return (
                  <div key={row.id}>
                    <div className="row-between" style={{ fontSize: 13, marginBottom: 4 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: row.color,
                          }}
                        />
                        {row.name}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {formatDurationCompact(row.sec)} ({pct}%)
                      </span>
                    </div>
                    <div
                      style={{
                        height: 8,
                        borderRadius: 999,
                        background: 'var(--card-muted)',
                        overflow: 'hidden',
                      }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.max(4, pct)}%`,
                          background: row.color,
                          borderRadius: 999,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
