import { Check, Pause, Play, Plus, RotateCcw, Save, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PageContainer } from '../../components/ui/PageContainer';
import { ProgressRing } from '../../components/ui/ProgressRing';
import { SUBJECT_COLORS, useAppTheme } from '../../constants/Theme';
import { useStudy } from '../../context/StudyContext';
import {
  formatDurationCompact,
  formatReadableDate,
  formatTimerClock,
  toLocalDateKey,
} from '../../utils/date';

const POMODORO_PRESETS = [15, 25, 45, 60];

export default function TimerScreen() {
  const theme = useAppTheme();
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
  } = useStudy();

  const [sessionNotes, setSessionNotes] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [manualTopic, setManualTopic] = useState('');
  const [manualMinutes, setManualMinutes] = useState('45');
  const [manualNotes, setManualNotes] = useState('');

  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLORS[0]);

  const activeSubject = snapshot.subjects.find((s) => s.id === activeSubjectId);
  const targetSec = pomodoroMinutes * 60;
  const remainingSec = Math.max(0, targetSec - elapsedSeconds);
  const ringProgress =
    timerMode === 'pomodoro'
      ? Math.min(1, elapsedSeconds / Math.max(1, targetSec))
      : (elapsedSeconds % 3600) / 3600;

  const displayClock =
    timerMode === 'pomodoro' && timerStatus !== 'idle'
      ? formatTimerClock(remainingSec)
      : timerMode === 'pomodoro'
        ? formatTimerClock(targetSec)
        : formatTimerClock(elapsedSeconds);

  const handleSaveTimer = async () => {
    await finishTimerSession(sessionNotes);
    setSessionNotes('');
  };

  const handleAddManual = async () => {
    const mins = Number(manualMinutes);
    if (!mins || mins <= 0) return;
    await addManualSession({
      subjectId: activeSubjectId,
      topic: manualTopic.trim() || activeSubject?.name || 'Study Session',
      durationMinutes: mins,
      dateKey: toLocalDateKey(),
      notes: manualNotes,
      mode: 'manual',
    });
    setManualTopic('');
    setManualMinutes('45');
    setManualNotes('');
    setShowManual(false);
  };

  const handleCreateSubject = async () => {
    if (!newSubjectName.trim()) return;
    await addSubject(newSubjectName, newSubjectColor, 60);
    setNewSubjectName('');
    setShowAddSubject(false);
  };

  return (
    <PageContainer>
      <View style={[styles.modeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={[styles.segmentWrap, { backgroundColor: theme.cardAlt }]}>
          <Pressable
            onPress={() => timerStatus === 'idle' && setTimerMode('stopwatch')}
            style={[styles.segmentBtn, timerMode === 'stopwatch' && { backgroundColor: theme.card }]}>
            <Text
              style={[
                styles.segmentText,
                { color: timerMode === 'stopwatch' ? theme.primary : theme.textMuted },
              ]}>
              Stopwatch
            </Text>
          </Pressable>
          <Pressable
            onPress={() => timerStatus === 'idle' && setTimerMode('pomodoro')}
            style={[styles.segmentBtn, timerMode === 'pomodoro' && { backgroundColor: theme.card }]}>
            <Text
              style={[
                styles.segmentText,
                { color: timerMode === 'pomodoro' ? theme.primary : theme.textMuted },
              ]}>
              Pomodoro
            </Text>
          </Pressable>
        </View>

        {timerMode === 'pomodoro' && (
          <View style={styles.presetRow}>
            {POMODORO_PRESETS.map((mins) => {
              const selected = pomodoroMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => timerStatus === 'idle' && setPomodoroMinutes(mins)}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: selected ? theme.primarySoft : theme.cardAlt,
                      borderColor: selected ? theme.primary : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.presetText,
                      { color: selected ? theme.primary : theme.textMuted },
                    ]}>
                    {mins}m
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Subject</Text>
            <Pressable onPress={() => setShowAddSubject((v) => !v)}>
              <Text style={[styles.linkText, { color: theme.primary }]}>
                {showAddSubject ? 'Cancel' : '+ Add Subject'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.chipsWrap}>
            {snapshot.subjects.map((subj) => {
              const selected = subj.id === activeSubjectId;
              return (
                <Pressable
                  key={subj.id}
                  onPress={() => setActiveSubjectId(subj.id)}
                  style={[
                    styles.subjectChip,
                    {
                      backgroundColor: selected ? `${subj.color}22` : theme.cardAlt,
                      borderColor: selected ? subj.color : theme.border,
                    },
                  ]}>
                  <View style={[styles.dot, { backgroundColor: subj.color }]} />
                  <Text style={[styles.subjectChipText, { color: theme.text }]}>{subj.name}</Text>
                </Pressable>
              );
            })}
          </View>

          {showAddSubject && (
            <View style={[styles.inlineBox, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}>
              <TextInput
                value={newSubjectName}
                onChangeText={setNewSubjectName}
                placeholder="Subject name (e.g., Physics)"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { backgroundColor: theme.card, color: theme.text, borderColor: theme.border }]}
              />
              <View style={styles.colorsRow}>
                {SUBJECT_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setNewSubjectColor(c)}
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: c },
                      newSubjectColor === c && styles.colorSwatchActive,
                    ]}
                  />
                ))}
                <Pressable
                  onPress={handleCreateSubject}
                  style={[styles.smallSaveBtn, { backgroundColor: theme.primary }]}>
                  <Check size={16} color={theme.onAccent} />
                  <Text style={[styles.smallSaveBtnText, { color: theme.onAccent }]}>Add</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Topic you are studying</Text>
          <TextInput
            value={activeTopic}
            onChangeText={setActiveTopic}
            placeholder="e.g., Binary Trees, Organic Chemistry Ch. 4..."
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
            ]}
          />
        </View>

        <View style={styles.ringSection}>
          <ProgressRing
            size={230}
            strokeWidth={14}
            progress={ringProgress}
            color={activeSubject?.color ?? theme.primary}
            trackColor={theme.cardAlt}>
            <Text style={[styles.clockText, { color: theme.text }]}>{displayClock}</Text>
            <Text style={[styles.clockSub, { color: theme.textMuted }]}>
              {timerStatus === 'running'
                ? 'Focus in progress'
                : timerStatus === 'paused'
                  ? `Paused • ${formatDurationCompact(elapsedSeconds)}`
                  : timerMode === 'pomodoro'
                    ? `${pomodoroMinutes} min focus block`
                    : 'Ready to track'}
            </Text>
          </ProgressRing>
        </View>

        <View style={styles.controlsRow}>
          {timerStatus === 'idle' && (
            <Pressable
              onPress={startTimer}
              style={[styles.mainActionBtn, { backgroundColor: theme.primary }]}>
              <Play size={18} color={theme.onAccent} fill={theme.onAccent} />
              <Text style={[styles.mainActionText, { color: theme.onAccent }]}>Start Study Session</Text>
            </Pressable>
          )}

          {timerStatus === 'running' && (
            <>
              <Pressable
                onPress={pauseTimer}
                style={[styles.secondaryActionBtn, { backgroundColor: theme.warningSoft }]}>
                <Pause size={18} color={theme.warning} />
                <Text style={[styles.secondaryActionText, { color: theme.warning }]}>Pause</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveTimer}
                style={[styles.mainActionBtn, { backgroundColor: theme.success }]}>
                <Save size={18} color={theme.onAccent} />
                <Text style={[styles.mainActionText, { color: theme.onAccent }]}>Finish & Save</Text>
              </Pressable>
            </>
          )}

          {timerStatus === 'paused' && (
            <>
              <Pressable
                onPress={resumeTimer}
                style={[styles.mainActionBtn, { backgroundColor: theme.primary }]}>
                <Play size={18} color={theme.onAccent} fill={theme.onAccent} />
                <Text style={[styles.mainActionText, { color: theme.onAccent }]}>Resume</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveTimer}
                style={[styles.secondaryActionBtn, { backgroundColor: theme.successSoft }]}>
                <Save size={18} color={theme.success} />
                <Text style={[styles.secondaryActionText, { color: theme.success }]}>Save</Text>
              </Pressable>
              <Pressable
                onPress={resetTimer}
                style={[styles.iconBtn, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}>
                <RotateCcw size={18} color={theme.textMuted} />
              </Pressable>
            </>
          )}
        </View>

        {timerStatus !== 'idle' && (
          <TextInput
            value={sessionNotes}
            onChangeText={setSessionNotes}
            placeholder="Optional session notes (what you solved or covered)..."
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
            ]}
          />
        )}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Log Past Study Time</Text>
            <Text style={[styles.cardSub, { color: theme.textMuted }]}>
              Studied away from the app? Add it manually.
            </Text>
          </View>
          <Pressable
            onPress={() => setShowManual((v) => !v)}
            style={[styles.secondaryBtn, { backgroundColor: theme.primarySoft }]}>
            <Plus size={15} color={theme.primary} />
            <Text style={[styles.linkText, { color: theme.primary }]}>
              {showManual ? 'Close' : 'Add Log'}
            </Text>
          </Pressable>
        </View>

        {showManual && (
          <View style={styles.manualForm}>
            <TextInput
              value={manualTopic}
              onChangeText={setManualTopic}
              placeholder="Topic studied"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
              ]}
            />
            <View style={styles.manualRow}>
              <TextInput
                value={manualMinutes}
                onChangeText={setManualMinutes}
                keyboardType="numeric"
                placeholder="Minutes"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  styles.minutesInput,
                  { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
                ]}
              />
              <TextInput
                value={manualNotes}
                onChangeText={setManualNotes}
                placeholder="Notes (optional)"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  styles.flexInput,
                  { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
                ]}
              />
            </View>
            <Pressable
              onPress={handleAddManual}
              style={[styles.mainActionBtn, { backgroundColor: theme.primary }]}>
              <Check size={16} color={theme.onAccent} />
              <Text style={[styles.mainActionText, { color: theme.onAccent }]}>Save Manual Study Log</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Recent Study Sessions</Text>
        {snapshot.sessions.length === 0 ? (
          <Text style={[styles.cardSub, { color: theme.textMuted }]}>
            No sessions logged yet. Start the timer above or add a manual log!
          </Text>
        ) : (
          <View style={styles.sessionsList}>
            {snapshot.sessions.slice(0, 15).map((sess) => {
              const subj = snapshot.subjects.find((s) => s.id === sess.subjectId);
              return (
                <View
                  key={sess.id}
                  style={[styles.sessionItem, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}>
                  <View style={styles.sessionLeft}>
                    <View style={styles.sessionTopRow}>
                      <View style={[styles.dot, { backgroundColor: subj?.color ?? '#94A3B8' }]} />
                      <Text style={[styles.sessionTopic, { color: theme.text }]}>{sess.topic}</Text>
                    </View>
                    <Text style={[styles.sessionMeta, { color: theme.textMuted }]}>
                      {subj?.name ?? 'General'} • {formatReadableDate(sess.dateKey)} • {sess.mode}
                    </Text>
                    {!!sess.notes && (
                      <Text style={[styles.sessionNotes, { color: theme.textMuted }]}>
                        {sess.notes}
                      </Text>
                    )}
                  </View>
                  <View style={styles.sessionRight}>
                    <Text style={[styles.sessionDuration, { color: theme.primary }]}>
                      {formatDurationCompact(sess.durationSeconds)}
                    </Text>
                    <Pressable onPress={() => deleteSession(sess.id)} hitSlop={8}>
                      <Trash2 size={16} color={theme.textMuted} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  modeCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 16,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  subjectChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inlineBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  colorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorSwatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  colorSwatchActive: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  smallSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    marginLeft: 'auto',
  },
  smallSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  ringSection: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  clockText: {
    fontSize: 40,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  clockSub: {
    fontSize: 12,
    marginTop: 4,
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  mainActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
  },
  mainActionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 12,
  },
  secondaryActionText: {
    fontSize: 15,
    fontWeight: '700',
  },
  iconBtn: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 13,
    marginTop: 2,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  manualForm: {
    gap: 10,
    marginTop: 4,
  },
  manualRow: {
    flexDirection: 'row',
    gap: 10,
  },
  minutesInput: {
    width: 100,
  },
  flexInput: {
    flex: 1,
  },
  sessionsList: {
    gap: 8,
  },
  sessionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  sessionLeft: {
    flex: 1,
    gap: 3,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sessionTopic: {
    fontSize: 14,
    fontWeight: '700',
  },
  sessionMeta: {
    fontSize: 12,
  },
  sessionNotes: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  sessionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sessionDuration: {
    fontSize: 14,
    fontWeight: '800',
  },
});
