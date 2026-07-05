import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { getActiveItems } from '../lib/db';
import { api } from '../lib/api';

export const GEOFENCE_TASK_NAME = 'background-geofence-task';

/**
 * This task fires when the OS detects the device has entered a registered geofence region.
 * It runs completely in the background without React state.
 */
TaskManager.defineTask(GEOFENCE_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.error('Geofence task error:', error);
    return;
  }

  const { eventType, region } = data as { eventType: Location.GeofencingEventType; region: Location.LocationRegion };

  if (eventType !== Location.GeofencingEventType.Enter) return;

  // The region identifier is the store ID
  const storeId = region.identifier;
  
  try {
    // 1. Fetch active items from local SQLite cache instantly
    const activeItems = getActiveItems();
    if (activeItems.length === 0) return;

    // TODO: In a real implementation we would query the local `stores` SQLite table 
    // to get the name and categories for this specific storeId.
    // For scaffolding, we mock a potential match:
    const mockStoreName = 'A Nearby Store';
    const mockStoreCategories = ['grocery']; 
    
    // Find matching items
    const matches = activeItems.filter(item => {
      // Basic mock check
      return item.category === 'grocery';
    });
    
    if (matches.length > 0) {
      // 2. Fire local notification immediately
      const primaryItem = matches[0];
      
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `🛒 Active Reminder!`,
          body: `You are near ${mockStoreName}. Don't forget to buy ${primaryItem.name}!`,
          categoryIdentifier: 'SHOPPING_REMINDER',
          data: {
            storeId,
            itemId: primaryItem.id,
            action: 'reminder',
          },
        },
        trigger: null, // fire immediately
      });

      // 3. Inform the server async so it records the notification in history (for deduplication)
      // This happens silently without blocking the task
      api.pingLocation(region.latitude, region.longitude).catch(err => {
        console.warn('Failed to sync location ping to API', err);
      });
    }

  } catch (err) {
    console.error('Error executing geofence evaluation:', err);
  }
});
