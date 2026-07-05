import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import { api } from '../lib/api';

export const LOCATION_SYNC_TASK_NAME = 'background-location-sync-task';

/**
 * Fires on significant location changes (e.g., cell tower handoff, moving >500m).
 * Used to ping the server so it can refresh the list of nearby stores 
 * and update the client geofences (Option B from spec: overcoming iOS 20 fence limit).
 */
TaskManager.defineTask(LOCATION_SYNC_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.error('Location sync task error:', error);
    return;
  }

  const { locations } = data as { locations: Location.LocationObject[] };
  
  if (locations && locations.length > 0) {
    const currentLocation = locations[0];
    
    try {
      // Send location ping to server.
      // The BullMQ worker on the server runs the PostGIS query and potentially
      // fires server-side push notifications (Phase 2).
      await api.pingLocation(
        currentLocation.coords.latitude, 
        currentLocation.coords.longitude
      );
      
      console.log('Background location synced to server', currentLocation.coords);
    } catch (err) {
      console.error('Failed to sync background location:', err);
    }
  }
});
