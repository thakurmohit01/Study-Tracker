import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const REMINDER_NOTIF_MAP_KEY = 'studyflow_reminder_notif_map_v1';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function loadNotifMap() {
  if (Platform.OS === 'web') return {};
  try {
    const raw = await AsyncStorage.getItem(REMINDER_NOTIF_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function saveNotifMap(map) {
  if (Platform.OS === 'web') return;
  try {
    await AsyncStorage.setItem(REMINDER_NOTIF_MAP_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal
  }
}

export async function requestReminderPermissions() {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (window.Notification.permission === 'granted') return true;
    if (window.Notification.permission === 'denied') return false;
    const result = await window.Notification.requestPermission();
    return result === 'granted';
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('study-reminders', {
      name: 'Study Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#6366F1',
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === 'granted') return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.status === 'granted';
}

export async function cancelReminderNotifications(reminderId) {
  if (Platform.OS === 'web') return;
  const map = await loadNotifMap();
  const ids = map[reminderId] ?? [];
  await Promise.all(
    ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined))
  );
  delete map[reminderId];
  await saveNotifMap(map);
}

export async function syncAllReminderNotifications(reminders) {
  if (Platform.OS === 'web') return;

  const hasPermission = await requestReminderPermissions();
  const map = await loadNotifMap();

  const allOldIds = Object.values(map).flat();
  await Promise.all(
    allOldIds.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined))
  );

  const nextMap = {};
  if (!hasPermission) {
    await saveNotifMap(nextMap);
    return;
  }

  for (const reminder of reminders) {
    if (!reminder.enabled) continue;
    const [hourStr, minStr] = reminder.timeHHMM.split(':');
    const hour = Number(hourStr);
    const minute = Number(minStr);
    if (Number.isNaN(hour) || Number.isNaN(minute)) continue;

    const scheduledIds = [];
    const content = {
      title: `Study Reminder: ${reminder.topic}`,
      body: reminder.notes.trim() || 'Time to start your planned study session.',
      sound: true,
      data: { reminderId: reminder.id, topic: reminder.topic },
    };

    try {
      if (reminder.repeatMode === 'daily') {
        const id = await Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            channelId: Platform.OS === 'android' ? 'study-reminders' : undefined,
            hour,
            minute,
          },
        });
        scheduledIds.push(id);
      } else if (reminder.repeatMode === 'weekdays' || reminder.repeatMode === 'custom') {
        const days =
          reminder.repeatMode === 'weekdays'
            ? [1, 2, 3, 4, 5]
            : reminder.daysOfWeek.length > 0
              ? reminder.daysOfWeek
              : [new Date().getDay()];

        for (const jsDay of days) {
          const id = await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              channelId: Platform.OS === 'android' ? 'study-reminders' : undefined,
              weekday: jsDay + 1,
              hour,
              minute,
            },
          });
          scheduledIds.push(id);
        }
      } else if (reminder.repeatMode === 'once') {
        const now = new Date();
        let targetDate;
        if (reminder.scheduledDate) {
          const [y, m, d] = reminder.scheduledDate.split('-').map(Number);
          targetDate = new Date(y, m - 1, d, hour, minute, 0, 0);
        } else {
          targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
          if (targetDate.getTime() <= now.getTime()) {
            targetDate.setDate(targetDate.getDate() + 1);
          }
        }

        if (targetDate.getTime() > now.getTime()) {
          const id = await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              channelId: Platform.OS === 'android' ? 'study-reminders' : undefined,
              date: targetDate,
            },
          });
          scheduledIds.push(id);
        }
      }
    } catch {
      // Ignore individual trigger scheduling errors
    }

    if (scheduledIds.length > 0) {
      nextMap[reminder.id] = scheduledIds;
    }
  }

  await saveNotifMap(nextMap);
}

export function triggerWebNotification(title, body) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission === 'granted') {
    new window.Notification(title, { body });
  }
}

export async function sendTestStudyNotification(topic = 'Deep Work Session') {
  const granted = await requestReminderPermissions();
  if (!granted) return false;

  if (Platform.OS === 'web') {
    triggerWebNotification(`StudyFlow: ${topic}`, 'Notifications are active on this browser.');
    return true;
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `StudyFlow: ${topic}`,
      body: 'Study reminders are working on this device!',
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      repeats: false,
    },
  });
  return true;
}
