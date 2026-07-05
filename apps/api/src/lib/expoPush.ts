import { Expo, ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';

const expo = new Expo({
  accessToken: process.env.EXPO_ACCESS_TOKEN,
  useFcmV1: true, // Use Firebase Cloud Messaging v1
});

export interface NotificationPayload {
  to: string;          // Expo push token
  title: string;
  body: string;
  data?: Record<string, unknown>;
  categoryIdentifier?: string; // for actionable notifications
}

/**
 * Send push notifications to one or more Expo push tokens.
 * Batches requests to stay within Expo's rate limits.
 */
export async function sendPushNotifications(
  notifications: NotificationPayload[]
): Promise<void> {
  const messages: ExpoPushMessage[] = notifications
    .filter((n) => Expo.isExpoPushToken(n.to))
    .map((n) => ({
      to: n.to,
      title: n.title,
      body: n.body,
      data: n.data,
      categoryIdentifier: n.categoryIdentifier,
      sound: 'default',
      priority: 'high',
    }));

  if (messages.length === 0) return;

  const chunks = expo.chunkPushNotifications(messages);
  const tickets: ExpoPushTicket[] = [];

  for (const chunk of chunks) {
    try {
      const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
      tickets.push(...ticketChunk);
    } catch (error) {
      console.error('Error sending push notification chunk:', error);
    }
  }

  // Log any errors from the tickets
  for (const ticket of tickets) {
    if (ticket.status === 'error') {
      console.error('Push notification error:', ticket.message, ticket.details);
    }
  }
}

/**
 * Convenience: send a single shopping reminder notification.
 */
export async function sendShoppingReminder({
  pushToken,
  itemName,
  storeName,
  itemId,
  storeId,
  notificationLogId,
}: {
  pushToken: string;
  itemName: string;
  storeName: string;
  itemId: string;
  storeId: string;
  notificationLogId: string;
}): Promise<void> {
  await sendPushNotifications([
    {
      to: pushToken,
      title: `🛒 You're near ${storeName}`,
      body: `Don't forget: ${itemName} is on your list!`,
      data: {
        type: 'shopping_reminder',
        itemId,
        storeId,
        notificationLogId,
      },
      categoryIdentifier: 'SHOPPING_REMINDER',
    },
  ]);
}
