import { router } from 'expo-router';
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  Clock,
  Flame,
  Play,
  Sparkles,
  TrendingUp,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LetterAvatar } from '../../components/LetterAvatar';
import { PageContainer } from '../../components/ui/PageContainer';
import { ProgressRing } from '../../components/ui/ProgressRing';
import { StudyHeatmap, SubjectBreakdown, WeeklyBarChart } from '../../components/ui/StudyCharts';
import { useAppTheme } from '../../constants/Theme';
import { useAuth } from '../../context/AuthContext';
import { useStudy } from '../../context/StudyContext';
import {
  addDaysToDateKey,
  calculateStreakDays,
  formatDurationCompact,
  formatTime12h,
  formatTimerClock,
  getLastNDaysKeys,
  toLocalDateKey,
} from '../../utils/date';

export default function DashboardScreen() {
  const theme = useAppTheme();
  const { user: authUser } = useAuth();
  const { snapshot, timerStatus, elapsedSeconds, activeTopic } = useStudy();

  const todayKey = toLocalDateKey();
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const greetingName = authUser?.fullName?.trim() || authUser?.username?.trim() || '';

  const stats = useMemo(() => {
    const secondsByDate = {};
    for (const s of snapshot.sessions) {
      secondsByDate[s.dateKey] = (secondsByDate[s.dateKey] ?? 0) + s.durationSeconds;
    }

    const todaySec = secondsByDate[todayKey] ?? 0;
    const last7Keys = getLastNDaysKeys(7, todayKey);
    const weekSec = last7Keys.reduce((acc, k) => acc + (secondsByDate[k] ?? 0), 0);
    const streak = calculateStreakDays(secondsByDate, todayKey);
    const totalSec = snapshot.sessions.reduce((acc, s) => acc + s.durationSeconds, 0);

    return { secondsByDate, todaySec, weekSec, streak, totalSec };
  }, [snapshot.sessions, todayKey]);

  const targetSec = Math.max(60, snapshot.dailyTargetMinutes * 60);
  const progress = Math.min(1, stats.todaySec / targetSec);
  const pctLabel = Math.round(progress * 100);

  const todayLog = snapshot.dailyLogs.find((l) => l.dateKey === todayKey);
  const tomorrowPlans = snapshot.planItems.filter((p) => p.targetDate === tomorrowKey);
  const activeReminders = snapshot.reminders.filter((r) => r.enabled).slice(0, 3);

  return (
    <PageContainer>
      {/* Greeting Header with LetterAvatar */}
      <View style={styles.headerRow}>
        <LetterAvatar name={authUser?.fullName || authUser?.username} size="md" />
        <View style={{ flex: 1 }}>
          <Text style={[styles.greeting, { color: theme.text }]}>
            {greetingName ? `Welcome back, ${greetingName.split(/\s+/)[0]}` : 'StudyFlow'}
          </Text>
          <Text style={[styles.dateSub, { color: theme.textMuted }]}>
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
        </View>
      </View>

      {timerStatus !== 'idle' && (
        <Pressable
          onPress={() => router.push('/timer')}
          style={[styles.liveBanner, { backgroundColor: theme.accent }]}>
          <View style={styles.liveLeft}>
            <Clock size={18} color={theme.onAccent} />
            <View>
              <Text style={[styles.liveTitle, { color: theme.onAccent }]}>
                {timerStatus === 'running' ? 'Studying now' : 'Timer paused'}:{' '}
                {activeTopic.trim() || 'Focus Session'}
              </Text>
              <Text style={[styles.liveSub, { color: theme.onAccent }]}>
                Tap to open timer & save session
              </Text>
            </View>
          </View>
          <Text style={[styles.liveClock, { color: theme.onAccent }]}>
            {formatTimerClock(elapsedSeconds)}
          </Text>
        </Pressable>
      )}

      <View style={[styles.heroCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.heroTop}>
          <ProgressRing
            size={132}
            strokeWidth={12}
            progress={progress}
            color={theme.accent}
            trackColor={theme.cardMuted}>
            <Text style={[styles.ringPct, { color: theme.ringPctColor }]}>{pctLabel}%</Text>
            <Text style={[styles.ringLabel, { color: theme.textMuted }]}>of daily goal</Text>
          </ProgressRing>

          <View style={styles.heroInfo}>
            <Text style={[styles.heroHeadline, { color: theme.text }]}>
              {formatDurationCompact(stats.todaySec)} studied today
            </Text>
            <Text style={[styles.heroGoalText, { color: theme.gold }]}>
              Daily target: {formatDurationCompact(targetSec)}
            </Text>

            <View style={styles.heroActions}>
              <Pressable
                onPress={() => router.push('/timer')}
                style={[styles.primaryBtn, { backgroundColor: theme.accent }]}>
                <Play size={15} color={theme.onAccent} fill={theme.onAccent} />
                <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>
                  Start Studying
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/reminders')}
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: theme.accentSoft, borderColor: theme.border },
                ]}>
                <Bell size={15} color={theme.accent} />
                <Text style={[styles.secondaryBtnText, { color: theme.accent }]}>Reminder</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.statIcon, { backgroundColor: theme.warningSoft }]}>
            <Flame size={18} color={theme.streak} />
          </View>
          <Text style={[styles.statValue, { color: theme.text }]}>{stats.streak}d</Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>Study Streak</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.statIcon, { backgroundColor: theme.accentSoft }]}>
            <TrendingUp size={18} color={theme.accent} />
          </View>
          <Text style={[styles.statValue, { color: theme.text }]}>
            {formatDurationCompact(stats.weekSec)}
          </Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>This Week</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.statIcon, { backgroundColor: theme.successSoft }]}>
            <Sparkles size={18} color={theme.success} />
          </View>
          <Text style={[styles.statValue, { color: theme.text }]}>
            {formatDurationCompact(stats.totalSec)}
          </Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>All-Time Total</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.statIcon, { backgroundColor: theme.cardMuted }]}>
            <Clock size={18} color={theme.text} />
          </View>
          <Text style={[styles.statValue, { color: theme.text }]}>{snapshot.sessions.length}</Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>Sessions Logged</Text>
        </View>
      </View>

      <View style={styles.twoCol}>
        <Pressable
          onPress={() => router.push('/journal')}
          style={[styles.card, styles.halfCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <BookOpen size={17} color={theme.accent} />
              <Text style={[styles.cardTitle, { color: theme.text }]}>What I Learned Today</Text>
            </View>
            <Text style={[styles.linkText, { color: theme.accent }]}>Edit</Text>
          </View>
          <Text style={[styles.previewText, { color: theme.textMuted }]} numberOfLines={3}>
            {todayLog?.whatILearned?.trim()
              ? todayLog.whatILearned
              : 'No reflection written yet today. Tap to summarize what you learned!'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/journal')}
          style={[styles.card, styles.halfCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <CalendarCheck2 size={17} color={theme.success} />
              <Text style={[styles.cardTitle, { color: theme.text }]}>Next-Day Plan</Text>
            </View>
            <Text style={[styles.linkText, { color: theme.accent }]}>
              {tomorrowPlans.length} tasks
            </Text>
          </View>
          {tomorrowPlans.length === 0 ? (
            <Text style={[styles.previewText, { color: theme.textMuted }]}>
              Plan tomorrow’s topics & time blocks so you start fast.
            </Text>
          ) : (
            <View style={styles.miniList}>
              {tomorrowPlans.slice(0, 3).map((item) => (
                <Text key={item.id} style={[styles.miniItem, { color: theme.text }]} numberOfLines={1}>
                  • {item.title} ({item.plannedMinutes}m)
                </Text>
              ))}
            </View>
          )}
        </Pressable>
      </View>

      <Pressable
        onPress={() => router.push('/reminders')}
        style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Bell size={17} color={theme.accent} />
            <Text style={[styles.cardTitle, { color: theme.text }]}>Active Study Reminders</Text>
          </View>
          <Text style={[styles.linkText, { color: theme.accent }]}>Manage</Text>
        </View>
        {activeReminders.length === 0 ? (
          <Text style={[styles.previewText, { color: theme.textMuted }]}>
            No reminders set yet. Schedule a study time & topic so you never miss a session.
          </Text>
        ) : (
          <View style={styles.reminderChips}>
            {activeReminders.map((rem) => (
              <View
                key={rem.id}
                style={[
                  styles.reminderChip,
                  { backgroundColor: theme.accentSoft, borderColor: theme.border },
                ]}>
                <Text style={[styles.reminderChipTime, { color: theme.accent }]}>
                  {formatTime12h(rem.timeHHMM)}
                </Text>
                <Text style={[styles.reminderChipTopic, { color: theme.text }]} numberOfLines={1}>
                  {rem.topic}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Pressable>

      <WeeklyBarChart
        secondsByDate={stats.secondsByDate}
        dailyTargetMinutes={snapshot.dailyTargetMinutes}
      />
      <StudyHeatmap
        secondsByDate={stats.secondsByDate}
        dailyTargetMinutes={snapshot.dailyTargetMinutes}
      />
      <SubjectBreakdown sessions={snapshot.sessions} subjects={snapshot.subjects} />
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
  },
  dateSub: {
    fontSize: 13,
    marginTop: 2,
  },
  liveBanner: {
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  liveTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  liveSub: {
    opacity: 0.85,
    fontSize: 12,
  },
  liveClock: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 20,
  },
  ringPct: {
    fontSize: 24,
    fontWeight: '800',
  },
  ringLabel: {
    fontSize: 11,
  },
  heroInfo: {
    flex: 1,
    minWidth: 200,
    gap: 6,
  },
  heroHeadline: {
    fontSize: 20,
    fontWeight: '800',
  },
  heroGoalText: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryBtnText: {
    fontWeight: '700',
    fontSize: 13,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontWeight: '700',
    fontSize: 13,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: 140,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  twoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  halfCard: {
    flex: 1,
    minWidth: 260,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
  },
  previewText: {
    fontSize: 13,
    lineHeight: 19,
  },
  miniList: {
    gap: 4,
  },
  miniItem: {
    fontSize: 13,
    fontWeight: '500',
  },
  reminderChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reminderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  reminderChipTime: {
    fontSize: 12,
    fontWeight: '800',
  },
  reminderChipTopic: {
    fontSize: 13,
    fontWeight: '600',
    maxWidth: 180,
  },
});
