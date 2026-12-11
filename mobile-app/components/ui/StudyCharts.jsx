import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../../constants/Theme';
import { formatDurationCompact, formatShortWeekday, getLastNDaysKeys } from '../../utils/date';

export function WeeklyBarChart({ secondsByDate, dailyTargetMinutes }) {
  const theme = useAppTheme();
  const days = getLastNDaysKeys(7);
  const targetSec = Math.max(1800, dailyTargetMinutes * 60);
  const maxSec = Math.max(targetSec, ...days.map((d) => secondsByDate[d] ?? 0));

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Last 7 Days</Text>
        <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
          Goal: {formatDurationCompact(targetSec)}/day
        </Text>
      </View>

      <View style={styles.barsRow}>
        {days.map((dateKey) => {
          const sec = secondsByDate[dateKey] ?? 0;
          const pct = sec > 0 ? Math.max(8, Math.round((sec / maxSec) * 100)) : 0;

          return (
            <View key={dateKey} style={styles.barCol}>
              <Text style={[styles.barValue, { color: theme.textMuted }]} numberOfLines={1}>
                {sec > 0 ? formatDurationCompact(sec) : '—'}
              </Text>
              <View style={[styles.barTrack, { backgroundColor: theme.cardMuted }]}>
                {sec > 0 && (
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${pct}%`,
                        backgroundColor: theme.accent,
                      },
                    ]}
                  />
                )}
              </View>
              <Text style={[styles.barLabel, { color: theme.textMuted }]}>
                {formatShortWeekday(dateKey)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function StudyHeatmap({ secondsByDate, dailyTargetMinutes }) {
  const theme = useAppTheme();
  const days = getLastNDaysKeys(28);
  const targetSec = Math.max(1800, dailyTargetMinutes * 60);

  const getCellColor = (sec) => {
    if (sec <= 0) return theme.cardMuted;
    const ratio = sec / targetSec;
    if (theme.mode === 'gruvbox') {
      if (ratio < 0.35) return '#504945';
      if (ratio < 0.7) return '#D65D0E';
      if (ratio < 1.0) return theme.accent;
      return theme.success;
    }
    if (ratio < 0.35) return '#DDD9FA';
    if (ratio < 0.7) return '#A5A0F5';
    if (ratio < 1.0) return theme.accent;
    return theme.success;
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>28-Day Consistency</Text>
        <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>Less → Goal</Text>
      </View>

      <View style={styles.heatmapGrid}>
        {days.map((dateKey) => {
          const sec = secondsByDate[dateKey] ?? 0;
          return (
            <View
              key={dateKey}
              style={[
                styles.heatCell,
                {
                  backgroundColor: getCellColor(sec),
                  borderColor: theme.border,
                },
              ]}
            />
          );
        })}
      </View>

      <View style={styles.legendRow}>
        {[0, 0.25, 0.55, 0.85, 1.1].map((mult, i) => (
          <View
            key={i}
            style={[styles.legendDot, { backgroundColor: getCellColor(mult * targetSec) }]}
          />
        ))}
        <Text style={[styles.legendText, { color: theme.textMuted }]}>
          Green = Daily target met
        </Text>
      </View>
    </View>
  );
}

export function SubjectBreakdown({ sessions, subjects }) {
  const theme = useAppTheme();

  const totals = new Map();
  let totalSec = 0;

  for (const s of sessions) {
    const key = s.subjectId ?? 'other';
    totals.set(key, (totals.get(key) ?? 0) + s.durationSeconds);
    totalSec += s.durationSeconds;
  }

  const rows = Array.from(totals.entries())
    .map(([id, sec]) => {
      const subj = subjects.find((s) => s.id === id);
      return {
        id,
        name: subj?.name ?? 'Other Topics',
        color: subj?.color ?? theme.textMuted,
        sec,
      };
    })
    .sort((a, b) => b.sec - a.sec);

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Time by Subject</Text>
        <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
          Total: {formatDurationCompact(totalSec)}
        </Text>
      </View>

      {rows.length === 0 ? (
        <Text style={[styles.emptyText, { color: theme.textMuted }]}>
          Log your first study session to see subject analytics.
        </Text>
      ) : (
        <View style={styles.subjectList}>
          {rows.map((row) => {
            const pct = totalSec > 0 ? Math.round((row.sec / totalSec) * 100) : 0;
            return (
              <View key={row.id} style={styles.subjectRow}>
                <View style={styles.subjectLabelRow}>
                  <View style={styles.subjectNameWrap}>
                    <View style={[styles.colorDot, { backgroundColor: row.color }]} />
                    <Text style={[styles.subjectName, { color: theme.text }]}>{row.name}</Text>
                  </View>
                  <Text style={[styles.subjectTime, { color: theme.textMuted }]}>
                    {formatDurationCompact(row.sec)} ({pct}%)
                  </Text>
                </View>
                <View style={[styles.subjectTrack, { backgroundColor: theme.cardMuted }]}>
                  <View
                    style={[
                      styles.subjectFill,
                      { width: `${Math.max(4, pct)}%`, backgroundColor: row.color },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 140,
    gap: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    gap: 6,
  },
  barValue: {
    fontSize: 10,
    fontWeight: '600',
  },
  barTrack: {
    flex: 1,
    width: '70%',
    maxWidth: 32,
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barLabel: {
    fontSize: 11,
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  heatCell: {
    width: '12.5%',
    aspectRatio: 1,
    maxWidth: 28,
    borderRadius: 6,
    borderWidth: 0.5,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 11,
    marginLeft: 4,
  },
  subjectList: {
    gap: 12,
  },
  subjectRow: {
    gap: 6,
  },
  subjectLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subjectNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  subjectName: {
    fontSize: 14,
    fontWeight: '600',
  },
  subjectTime: {
    fontSize: 13,
    fontWeight: '500',
  },
  subjectTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  subjectFill: {
    height: '100%',
    borderRadius: 999,
  },
  emptyText: {
    fontSize: 13,
  },
});
