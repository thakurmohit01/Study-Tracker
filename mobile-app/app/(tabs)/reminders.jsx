import { Bell, BellRing, Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { PageContainer } from '../../components/ui/PageContainer';
import { useAppTheme } from '../../constants/Theme';
import { useStudy } from '../../context/StudyContext';
import { requestReminderPermissions, sendTestStudyNotification } from '../../services/notifications';
import { formatTime12h, toLocalDateKey } from '../../utils/date';

const QUICK_TIMES = ['07:00', '09:00', '16:00', '19:00', '21:00'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function RemindersScreen() {
  const theme = useAppTheme();
  const { snapshot, addReminder, toggleReminder, deleteReminder } = useStudy();

  const [topic, setTopic] = useState('');
  const [subjectId, setSubjectId] = useState(snapshot.subjects[0]?.id ?? null);
  const [timeHHMM, setTimeHHMM] = useState('19:00');
  const [repeatMode, setRepeatMode] = useState('daily');
  const [daysOfWeek, setDaysOfWeek] = useState([1, 3, 5]);
  const [scheduledDate, setScheduledDate] = useState(toLocalDateKey());
  const [notes, setNotes] = useState('');
  const [statusMessage, setStatusMessage] = useState(null);

  const toggleDay = (dayIndex) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex].sort()
    );
  };

  const handleTestNotification = async () => {
    const ok = await sendTestStudyNotification(topic.trim() || 'Study Session');
    setStatusMessage(
      ok
        ? Platform.OS === 'web'
          ? 'Browser notifications enabled! Test alert sent.'
          : 'Device notifications enabled! Test alert arrives in 2 seconds.'
        : 'Notification permission was denied. Enable notifications in browser or device settings.'
    );
  };

  const handleAddReminder = async () => {
    const cleanTime = timeHHMM.trim();
    if (!topic.trim()) {
      setStatusMessage('Please enter what topic you plan to study.');
      return;
    }
    if (!/^\d{1,2}:\d{2}$/.test(cleanTime)) {
      setStatusMessage('Enter time in 24h HH:MM format (e.g. 19:30 or 08:00).');
      return;
    }
    const [h, m] = cleanTime.split(':').map(Number);
    if (h < 0 || h > 23 || m < 0 || m > 59) {
      setStatusMessage('Please enter a valid hour (00-23) and minute (00-59).');
      return;
    }
    const normalizedTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

    await requestReminderPermissions();
    await addReminder({
      topic,
      subjectId,
      timeHHMM: normalizedTime,
      repeatMode,
      daysOfWeek: repeatMode === 'custom' ? daysOfWeek : [],
      scheduledDate: repeatMode === 'once' ? scheduledDate : null,
      notes,
    });

    setTopic('');
    setNotes('');
    setStatusMessage(`Reminder scheduled for ${formatTime12h(normalizedTime)}.`);
  };

  const describeSchedule = (mode, days, onceDate) => {
    if (mode === 'daily') return 'Every day';
    if (mode === 'weekdays') return 'Mon – Fri';
    if (mode === 'once') return onceDate ? `Once on ${onceDate}` : 'One time';
    if (days.length === 0) return 'Custom';
    return days.map((d) => WEEKDAYS[d]).join(', ');
  };

  return (
    <PageContainer>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]}>
              <BellRing size={18} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Study Reminders</Text>
              <Text style={[styles.cardSub, { color: theme.textMuted }]}>
                {Platform.OS === 'web'
                  ? 'Alerts trigger in browser while open + sync to your phone.'
                  : 'Native local notifications fire on your phone even offline.'}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={handleTestNotification}
            style={[styles.testBtn, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.testBtnText, { color: theme.primary }]}>Test Alert</Text>
          </Pressable>
        </View>
        {!!statusMessage && (
          <Text style={[styles.statusBanner, { color: theme.primary, backgroundColor: theme.primarySoft }]}>
            {statusMessage}
          </Text>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Schedule Study Time & Topic</Text>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>Topic you are going to study</Text>
          <TextInput
            value={topic}
            onChangeText={setTopic}
            placeholder="e.g., Linear Algebra Practice, React Native Navigation..."
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>Subject</Text>
          <View style={styles.chipsWrap}>
            {snapshot.subjects.map((subj) => {
              const active = subj.id === subjectId;
              return (
                <Pressable
                  key={subj.id}
                  onPress={() => setSubjectId(subj.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? `${subj.color}22` : theme.cardAlt,
                      borderColor: active ? subj.color : theme.border,
                    },
                  ]}>
                  <View style={[styles.dot, { backgroundColor: subj.color }]} />
                  <Text style={[styles.chipText, { color: theme.text }]}>{subj.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>Time (24h HH:MM)</Text>
          <View style={styles.timeRow}>
            <TextInput
              value={timeHHMM}
              onChangeText={setTimeHHMM}
              placeholder="19:00"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                styles.timeInput,
                { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
              ]}
            />
            <View style={styles.quickTimes}>
              {QUICK_TIMES.map((qt) => (
                <Pressable
                  key={qt}
                  onPress={() => setTimeHHMM(qt)}
                  style={[
                    styles.timeChip,
                    {
                      backgroundColor: timeHHMM === qt ? theme.primarySoft : theme.cardAlt,
                      borderColor: timeHHMM === qt ? theme.primary : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.timeChipText,
                      { color: timeHHMM === qt ? theme.primary : theme.textMuted },
                    ]}>
                    {formatTime12h(qt)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>Repeat</Text>
          <View style={styles.chipsWrap}>
            {['daily', 'weekdays', 'custom', 'once'].map((mode) => {
              const selected = repeatMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setRepeatMode(mode)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? theme.primarySoft : theme.cardAlt,
                      borderColor: selected ? theme.primary : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? theme.primary : theme.textMuted, textTransform: 'capitalize' },
                    ]}>
                    {mode}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {repeatMode === 'custom' && (
            <View style={styles.daysRow}>
              {WEEKDAYS.map((label, idx) => {
                const selected = daysOfWeek.includes(idx);
                return (
                  <Pressable
                    key={label}
                    onPress={() => toggleDay(idx)}
                    style={[
                      styles.dayBtn,
                      {
                        backgroundColor: selected ? theme.primary : theme.cardAlt,
                        borderColor: selected ? theme.primary : theme.border,
                      },
                    ]}>
                    <Text style={[styles.dayBtnText, { color: selected ? theme.onAccent : theme.textMuted }]}>
                      {label.slice(0, 2)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {repeatMode === 'once' && (
            <TextInput
              value={scheduledDate}
              onChangeText={setScheduledDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
              ]}
            />
          )}
        </View>

        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Reminder note (optional, e.g., Chapter 3 exercises)"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
          ]}
        />

        <Pressable
          onPress={handleAddReminder}
          style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
          <Plus size={18} color={theme.onAccent} />
          <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>Create Reminder</Text>
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          Your Reminders ({snapshot.reminders.length})
        </Text>

        {snapshot.reminders.length === 0 ? (
          <Text style={[styles.cardSub, { color: theme.textMuted }]}>
            No reminders yet. Add one above to stay consistent!
          </Text>
        ) : (
          <View style={styles.list}>
            {snapshot.reminders.map((rem) => {
              const subj = snapshot.subjects.find((s) => s.id === rem.subjectId);
              return (
                <View
                  key={rem.id}
                  style={[
                    styles.reminderRow,
                    {
                      backgroundColor: theme.cardAlt,
                      borderColor: theme.border,
                      opacity: rem.enabled ? 1 : 0.6,
                    },
                  ]}>
                  <View style={styles.reminderLeft}>
                    <View style={styles.reminderTop}>
                      <Bell size={15} color={subj?.color ?? theme.primary} />
                      <Text style={[styles.reminderTime, { color: theme.primary }]}>
                        {formatTime12h(rem.timeHHMM)}
                      </Text>
                      <Text style={[styles.schedulePill, { color: theme.textMuted }]}>
                        • {describeSchedule(rem.repeatMode, rem.daysOfWeek, rem.scheduledDate)}
                      </Text>
                    </View>
                    <Text style={[styles.reminderTopic, { color: theme.text }]}>{rem.topic}</Text>
                    <Text style={[styles.reminderSub, { color: theme.textMuted }]}>
                      {subj?.name ?? 'General'}
                      {rem.notes ? ` — ${rem.notes}` : ''}
                    </Text>
                  </View>
                  <View style={styles.reminderActions}>
                    <Switch
                      value={rem.enabled}
                      onValueChange={() => toggleReminder(rem.id)}
                      trackColor={{ false: theme.border, true: theme.primary }}
                    />
                    <Pressable onPress={() => deleteReminder(rem.id)} hitSlop={8}>
                      <Trash2 size={17} color={theme.textMuted} />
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
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2,
  },
  testBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  testBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusBanner: {
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  timeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  timeInput: {
    width: 96,
    fontWeight: '700',
  },
  quickTimes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  timeChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  timeChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayBtn: {
    width: 38,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    gap: 10,
  },
  reminderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  reminderLeft: {
    flex: 1,
    gap: 3,
  },
  reminderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reminderTime: {
    fontSize: 14,
    fontWeight: '800',
  },
  schedulePill: {
    fontSize: 12,
    fontWeight: '500',
  },
  reminderTopic: {
    fontSize: 15,
    fontWeight: '700',
  },
  reminderSub: {
    fontSize: 12,
  },
  reminderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
