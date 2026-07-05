import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { api } from '../lib/api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function useNotifications() {
  const router = useRouter();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    registerForPushNotificationsAsync().then((token) => {
      if (token) {
        // Save the push token to the user's settings profile in Supabase
        supabase.auth.getUser().then(({ data: { user } }) => {
          if (user) {
            supabase
              .from('users')
              .update({ settings: { push_token: token } })
              .eq('id', user.id);
          }
        });
      }
    });

    // Handle actionable buttons (Bought it / Remind me later) 
    responseListener.current = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const actionId = response.actionIdentifier;
      const data = response.notification.request.content.data;
      
      const { itemId, notificationLogId } = data as { itemId: string; notificationLogId: string };

      if (actionId === 'BOUGHT_IT') {
        // Mark bought and record history
        await api.updateItem(itemId, { status: 'bought' });
        if (notificationLogId) await api.actionNotification(notificationLogId, 'bought');
      } else if (actionId === 'REMIND_LATER') {
         // Snooze (1h from now)
        const snoozeDate = new Date();
        snoozeDate.setHours(snoozeDate.getHours() + 1);
        await api.updateItem(itemId, { status: 'snoozed', snoozed_until: snoozeDate.toISOString() });
        if (notificationLogId) await api.actionNotification(notificationLogId, 'snoozed');
      } else if (actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        // Simple tap on the notification banner -> Open the app
        router.navigate('/');
      }
    });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);
}

async function registerForPushNotificationsAsync(): Promise<string | null> {
  // Set up action categories
  await Notifications.setNotificationCategoryAsync('SHOPPING_REMINDER', [
    { identifier: 'BOUGHT_IT', buttonTitle: '✓ Bought it' },
    { identifier: 'REMIND_LATER', buttonTitle: 'Remind me later' },
  ]);

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  
  if (finalStatus !== 'granted') return null;

  try {
    const token = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_PROJECT_ID, // Automatically populated by Expo config
    });
    return token.data;
  } catch (err) {
    console.warn('Could not get push token', err);
    return null;
  }
}
