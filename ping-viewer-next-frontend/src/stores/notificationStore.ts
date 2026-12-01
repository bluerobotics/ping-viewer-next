import { defineStore } from 'pinia';
import type { Ref } from 'vue';
import { ref } from 'vue';

/** The fields a caller supplies; the store adds the id, read state and timestamp. */
export interface NotificationInput {
  title: string;
  message: string;
  icon?: string;
  color?: string;
  device_type?: string;
  slot?: number;
}

export interface AppNotification extends NotificationInput {
  id: number;
  read: boolean;
  timestamp: Date;
  device_type: string;
}

export interface NotificationStore {
  notifications: Ref<AppNotification[]>;
  addNotification: (notification: NotificationInput) => void;
  removeNotification: (id: number) => void;
  clearNotifications: () => void;
  markAsRead: (id: number) => void;
  markAllAsRead: () => void;
}

export const useNotificationStore = defineStore('notifications', (): NotificationStore => {
  const notifications = ref<AppNotification[]>([]);
  const nextId = ref(1);

  const addNotification = (notification: NotificationInput): void => {
    const id = nextId.value++;
    notifications.value.push({
      id,
      ...notification,
      read: false,
      timestamp: new Date(),
      device_type: notification.device_type || 'unknown',
    });
  };

  const removeNotification = (id: number): void => {
    const index = notifications.value.findIndex((n) => n.id === id);
    if (index !== -1) {
      notifications.value.splice(index, 1);
    }
  };

  const clearNotifications = (): void => {
    notifications.value = [];
  };

  const markAsRead = (id: number): void => {
    const notification = notifications.value.find((n) => n.id === id);
    if (notification) {
      notification.read = true;
    }
  };

  const markAllAsRead = (): void => {
    for (const notification of notifications.value) {
      notification.read = true;
    }
  };

  return {
    notifications,
    addNotification,
    removeNotification,
    clearNotifications,
    markAsRead,
    markAllAsRead,
  };
});
