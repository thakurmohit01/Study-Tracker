import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAppTheme } from '../constants/Theme';
import { COMMON_TIMEZONES } from '../utils/validation';

export function TimezonePicker({ value, onChange }) {
  const theme = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const options = useMemo(() => {
    const base =
      value && !COMMON_TIMEZONES.includes(value) ? [value, ...COMMON_TIMEZONES] : COMMON_TIMEZONES;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((tz) => tz.toLowerCase().includes(q));
  }, [value, query]);

  return (
    <>
      <Pressable
        onPress={() => {
          setQuery('');
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel="Select time zone"
        style={[
          styles.trigger,
          {
            backgroundColor: theme.inputBg,
            borderColor: theme.border,
          },
        ]}>
        <Text style={[styles.triggerText, { color: value ? theme.text : theme.textMuted }]} numberOfLines={1}>
          {value || 'Select time zone'}
        </Text>
        <ChevronDown size={16} color={theme.textMuted} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}>
        <View style={styles.modalWrap}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>Select Time Zone</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                <X size={20} color={theme.textMuted} />
              </Pressable>
            </View>

            <View
              style={[
                styles.searchRow,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
              ]}>
              <Search size={16} color={theme.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search city or region (e.g. Kolkata, London)..."
                placeholderTextColor={theme.textMuted}
                style={[styles.searchInput, { color: theme.text }]}
                autoCapitalize="none"
              />
            </View>

            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {options.length === 0 ? (
                <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                  No matching time zones found.
                </Text>
              ) : (
                options.map((tz) => {
                  const selected = tz === value;
                  return (
                    <Pressable
                      key={tz}
                      onPress={() => {
                        onChange(tz);
                        setOpen(false);
                      }}
                      style={[
                        styles.optionRow,
                        {
                          backgroundColor: selected ? theme.accentSoft : 'transparent',
                          borderBottomColor: theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.optionText,
                          {
                            color: selected ? theme.accent : theme.text,
                            fontWeight: selected ? '700' : '500',
                          },
                        ]}>
                        {tz}
                      </Text>
                      {selected && <Check size={16} color={theme.accent} />}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  triggerText: {
    fontSize: 14,
    flex: 1,
  },
  modalWrap: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '72%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 2,
  },
  list: {
    maxHeight: 340,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderBottomWidth: 0.5,
  },
  optionText: {
    fontSize: 14,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 13,
  },
});
