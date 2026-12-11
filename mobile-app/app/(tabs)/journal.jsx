import { router } from 'expo-router';
import {
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Play,
  Plus,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PageContainer } from '../../components/ui/PageContainer';
import { useAppTheme } from '../../constants/Theme';
import { useStudy } from '../../context/StudyContext';
import { addDaysToDateKey, formatReadableDate, toLocalDateKey } from '../../utils/date';

const MOODS = [
  { key: 'focused', label: 'Deep Focus' },
  { key: 'good', label: 'Good Flow' },
  { key: 'tired', label: 'Tired' },
  { key: 'struggled', label: 'Tough Day' },
];

const PLAN_MINUTES = [15, 30, 45, 60, 90];

export default function JournalAndPlanScreen() {
  const theme = useAppTheme();
  const {
    snapshot,
    saveDailyLog,
    addPlanItem,
    togglePlanItem,
    deletePlanItem,
    setActiveSubjectId,
    setActiveTopic,
  } = useStudy();

  const todayKey = toLocalDateKey();
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const [sectionTab, setSectionTab] = useState('learned');

  const [logDateKey, setLogDateKey] = useState(todayKey);
  const existingLog = snapshot.dailyLogs.find((l) => l.dateKey === logDateKey);

  const [whatILearned, setWhatILearned] = useState('');
  const [takeaways, setTakeaways] = useState([]);
  const [newTakeaway, setNewTakeaway] = useState('');
  const [mood, setMood] = useState('good');
  const [focusRating, setFocusRating] = useState(4);
  const [savedNotice, setSavedNotice] = useState(null);

  useEffect(() => {
    setWhatILearned(existingLog?.whatILearned ?? '');
    setTakeaways(existingLog?.keyTakeaways ?? []);
    setMood(existingLog?.mood ?? 'good');
    setFocusRating(existingLog?.focusRating ?? 4);
    setSavedNotice(null);
  }, [logDateKey, existingLog]);

  const handleAddTakeaway = () => {
    if (!newTakeaway.trim()) return;
    setTakeaways((prev) => [...prev, newTakeaway.trim()]);
    setNewTakeaway('');
  };

  const handleSaveJournal = async () => {
    await saveDailyLog({
      dateKey: logDateKey,
      whatILearned,
      keyTakeaways: takeaways,
      mood,
      focusRating,
    });
    setSavedNotice(`Saved reflection for ${formatReadableDate(logDateKey)}!`);
  };

  const [planDateKey, setPlanDateKey] = useState(tomorrowKey);
  const [planTitle, setPlanTitle] = useState('');
  const [planSubjectId, setPlanSubjectId] = useState(snapshot.subjects[0]?.id ?? null);
  const [plannedMinutes, setPlannedMinutes] = useState(45);
  const [priority, setPriority] = useState('medium');

  const itemsForDate = snapshot.planItems.filter((p) => p.targetDate === planDateKey);
  const completedCount = itemsForDate.filter((p) => p.completed).length;
  const totalPlannedMin = itemsForDate.reduce((sum, p) => sum + p.plannedMinutes, 0);

  const handleAddPlan = async () => {
    if (!planTitle.trim()) return;
    await addPlanItem({
      targetDate: planDateKey,
      title: planTitle,
      subjectId: planSubjectId,
      plannedMinutes,
      priority,
    });
    setPlanTitle('');
  };

  const handleStartFromPlan = (title, subjectId) => {
    setActiveSubjectId(subjectId);
    setActiveTopic(title);
    router.push('/timer');
  };

  return (
    <PageContainer>
      <View style={[styles.segmentWrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Pressable
          onPress={() => setSectionTab('learned')}
          style={[styles.segmentBtn, sectionTab === 'learned' && { backgroundColor: theme.primarySoft }]}>
          <BookOpen
            size={16}
            color={sectionTab === 'learned' ? theme.primary : theme.textMuted}
          />
          <Text
            style={[
              styles.segmentText,
              { color: sectionTab === 'learned' ? theme.primary : theme.textMuted },
            ]}>
            What I Learned
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSectionTab('plan')}
          style={[styles.segmentBtn, sectionTab === 'plan' && { backgroundColor: theme.primarySoft }]}>
          <CalendarPlus
            size={16}
            color={sectionTab === 'plan' ? theme.primary : theme.textMuted}
          />
          <Text
            style={[
              styles.segmentText,
              { color: sectionTab === 'plan' ? theme.primary : theme.textMuted },
            ]}>
            Next-Day Plan ({itemsForDate.length})
          </Text>
        </Pressable>
      </View>

      {sectionTab === 'learned' ? (
        <>
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.headerRow}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Daily Study Reflection</Text>
              <View style={styles.dateChips}>
                {[yesterdayKey, todayKey].map((dk) => (
                  <Pressable
                    key={dk}
                    onPress={() => setLogDateKey(dk)}
                    style={[
                      styles.smallChip,
                      {
                        backgroundColor: logDateKey === dk ? theme.primarySoft : theme.cardAlt,
                        borderColor: logDateKey === dk ? theme.primary : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.smallChipText,
                        { color: logDateKey === dk ? theme.primary : theme.textMuted },
                      ]}>
                      {formatReadableDate(dk)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Study Mood</Text>
              <View style={styles.chipsWrap}>
                {MOODS.map((m) => {
                  const selected = mood === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setMood(m.key)}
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
                          { color: selected ? theme.primary : theme.textMuted },
                        ]}>
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Focus Rating</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Pressable key={rating} onPress={() => setFocusRating(rating)} hitSlop={6}>
                    <Star
                      size={24}
                      color={rating <= focusRating ? theme.warning : theme.border}
                      fill={rating <= focusRating ? theme.warning : 'none'}
                    />
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textMuted }]}>
                What did you learn whole day?
              </Text>
              <TextInput
                value={whatILearned}
                onChangeText={setWhatILearned}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
                placeholder="Write a summary of concepts understood, problems solved, and things to revise..."
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.textarea,
                  { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textMuted }]}>Key Takeaways</Text>
              <View style={styles.inlineRow}>
                <TextInput
                  value={newTakeaway}
                  onChangeText={setNewTakeaway}
                  onSubmitEditing={handleAddTakeaway}
                  placeholder="Add a key formula, rule, or takeaway..."
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    styles.flexInput,
                    { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
                  ]}
                />
                <Pressable
                  onPress={handleAddTakeaway}
                  style={[styles.addSquareBtn, { backgroundColor: theme.primary }]}>
                  <Plus size={18} color={theme.onAccent} />
                </Pressable>
              </View>

              {takeaways.length > 0 && (
                <View style={styles.takeawaysList}>
                  {takeaways.map((t, idx) => (
                    <View
                      key={`${t}-${idx}`}
                      style={[styles.takeawayRow, { backgroundColor: theme.cardAlt }]}>
                      <Text style={[styles.takeawayText, { color: theme.text }]}>• {t}</Text>
                      <Pressable
                        onPress={() => setTakeaways((prev) => prev.filter((_, i) => i !== idx))}
                        hitSlop={8}>
                        <X size={15} color={theme.textMuted} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {!!savedNotice && (
              <Text
                style={[styles.noticeText, { color: theme.success, backgroundColor: theme.successSoft }]}>
                {savedNotice}
              </Text>
            )}

            <Pressable
              onPress={handleSaveJournal}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
              <Save size={17} color={theme.onAccent} />
              <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>Save Daily Reflection</Text>
            </Pressable>
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Past Reflections</Text>
            {snapshot.dailyLogs.length === 0 ? (
              <Text style={[styles.subText, { color: theme.textMuted }]}>
                Your daily learning logs will appear here once saved.
              </Text>
            ) : (
              <View style={styles.list}>
                {snapshot.dailyLogs.slice(0, 10).map((log) => (
                  <Pressable
                    key={log.id}
                    onPress={() => setLogDateKey(log.dateKey)}
                    style={[
                      styles.pastLogCard,
                      { backgroundColor: theme.cardAlt, borderColor: theme.border },
                    ]}>
                    <View style={styles.headerRow}>
                      <Text style={[styles.pastLogDate, { color: theme.primary }]}>
                        {formatReadableDate(log.dateKey)} ({log.dateKey})
                      </Text>
                      <Text style={[styles.pastLogMeta, { color: theme.textMuted }]}>
                        ★ {log.focusRating}/5 • {log.mood}
                      </Text>
                    </View>
                    {!!log.whatILearned && (
                      <Text style={[styles.pastLogBody, { color: theme.text }]}>
                        {log.whatILearned}
                      </Text>
                    )}
                    {log.keyTakeaways.length > 0 && (
                      <Text style={[styles.pastLogTakeaways, { color: theme.textMuted }]}>
                        {log.keyTakeaways.length} key takeaway(s)
                      </Text>
                    )}
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </>
      ) : (
        <>
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.headerRow}>
              <View>
                <Text style={[styles.cardTitle, { color: theme.text }]}>Study Planner</Text>
                <Text style={[styles.subText, { color: theme.textMuted }]}>
                  {completedCount}/{itemsForDate.length} completed • {totalPlannedMin}m planned
                </Text>
              </View>
              <View style={styles.dateChips}>
                {[todayKey, tomorrowKey].map((dk) => (
                  <Pressable
                    key={dk}
                    onPress={() => setPlanDateKey(dk)}
                    style={[
                      styles.smallChip,
                      {
                        backgroundColor: planDateKey === dk ? theme.primarySoft : theme.cardAlt,
                        borderColor: planDateKey === dk ? theme.primary : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.smallChipText,
                        { color: planDateKey === dk ? theme.primary : theme.textMuted },
                      ]}>
                      {formatReadableDate(dk)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <TextInput
              value={planTitle}
              onChangeText={setPlanTitle}
              placeholder={`Add topic for ${formatReadableDate(planDateKey)} (e.g., Revise SQL Joins)`}
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border },
              ]}
            />

            <View style={styles.chipsWrap}>
              {snapshot.subjects.map((subj) => {
                const selected = subj.id === planSubjectId;
                return (
                  <Pressable
                    key={subj.id}
                    onPress={() => setPlanSubjectId(subj.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? `${subj.color}22` : theme.cardAlt,
                        borderColor: selected ? subj.color : theme.border,
                      },
                    ]}>
                    <View style={[styles.dot, { backgroundColor: subj.color }]} />
                    <Text style={[styles.chipText, { color: theme.text }]}>{subj.name}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.planMetaRow}>
              <View style={styles.chipsWrap}>
                {PLAN_MINUTES.map((mins) => (
                  <Pressable
                    key={mins}
                    onPress={() => setPlannedMinutes(mins)}
                    style={[
                      styles.smallChip,
                      {
                        backgroundColor: plannedMinutes === mins ? theme.primarySoft : theme.cardAlt,
                        borderColor: plannedMinutes === mins ? theme.primary : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.smallChipText,
                        { color: plannedMinutes === mins ? theme.primary : theme.textMuted },
                      ]}>
                      {mins}m
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.chipsWrap}>
                {['low', 'medium', 'high'].map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => setPriority(p)}
                    style={[
                      styles.smallChip,
                      {
                        backgroundColor: priority === p ? theme.warningSoft : theme.cardAlt,
                        borderColor: priority === p ? theme.warning : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.smallChipText,
                        {
                          color: priority === p ? theme.warning : theme.textMuted,
                          textTransform: 'capitalize',
                        },
                      ]}>
                      {p}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <Pressable
              onPress={handleAddPlan}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
              <Plus size={18} color={theme.onAccent} />
              <Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>
                Add to {formatReadableDate(planDateKey)}’s Plan
              </Text>
            </Pressable>
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {formatReadableDate(planDateKey)}’s Study Checklist
            </Text>

            {itemsForDate.length === 0 ? (
              <Text style={[styles.subText, { color: theme.textMuted }]}>
                Nothing planned for {formatReadableDate(planDateKey)} yet. Add your top topics above!
              </Text>
            ) : (
              <View style={styles.list}>
                {itemsForDate.map((item) => {
                  const subj = snapshot.subjects.find((s) => s.id === item.subjectId);
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.planItemRow,
                        { backgroundColor: theme.cardAlt, borderColor: theme.border },
                      ]}>
                      <Pressable
                        onPress={() => togglePlanItem(item.id)}
                        style={styles.planLeft}
                        hitSlop={6}>
                        {item.completed ? (
                          <CheckCircle2 size={22} color={theme.success} />
                        ) : (
                          <Circle size={22} color={theme.textMuted} />
                        )}
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.planTitle,
                              {
                                color: item.completed ? theme.textMuted : theme.text,
                                textDecorationLine: item.completed ? 'line-through' : 'none',
                              },
                            ]}>
                            {item.title}
                          </Text>
                          <Text style={[styles.planSub, { color: theme.textMuted }]}>
                            {subj?.name ?? 'General'} • {item.plannedMinutes}m • {item.priority}
                          </Text>
                        </View>
                      </Pressable>

                      <View style={styles.planActions}>
                        <Pressable
                          onPress={() => handleStartFromPlan(item.title, item.subjectId)}
                          style={[styles.playMiniBtn, { backgroundColor: theme.primarySoft }]}
                          hitSlop={6}>
                          <Play size={14} color={theme.primary} fill={theme.primary} />
                        </Pressable>
                        <Pressable onPress={() => deletePlanItem(item.id)} hitSlop={8}>
                          <Trash2 size={16} color={theme.textMuted} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </>
      )}
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 10,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
  },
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
    flexWrap: 'wrap',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  subText: {
    fontSize: 13,
    marginTop: 2,
  },
  dateChips: {
    flexDirection: 'row',
    gap: 6,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  smallChipText: {
    fontSize: 12,
    fontWeight: '700',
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
  starsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  textarea: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    minHeight: 110,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  flexInput: {
    flex: 1,
  },
  addSquareBtn: {
    width: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  takeawaysList: {
    gap: 6,
  },
  takeawayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    gap: 10,
  },
  takeawayText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  noticeText: {
    padding: 10,
    borderRadius: 10,
    fontSize: 13,
    fontWeight: '600',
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
  pastLogCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  pastLogDate: {
    fontSize: 13,
    fontWeight: '700',
  },
  pastLogMeta: {
    fontSize: 12,
  },
  pastLogBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  pastLogTakeaways: {
    fontSize: 11,
    fontWeight: '600',
  },
  planMetaRow: {
    gap: 10,
  },
  planItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  planLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  planTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  planSub: {
    fontSize: 12,
    marginTop: 2,
  },
  planActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playMiniBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
