import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import * as Location from 'expo-location';
import { GEOFENCE_TASK_NAME } from '../tasks/geofenceTask';
import { LOCATION_SYNC_TASK_NAME } from '../tasks/locationTask';

export function useGeofencing() {
  const [hasPermission, setHasPermission] = useState(false);
  const [isTracking, setIsTracking] = useState(false);

  useEffect(() => {
    checkPermissions();
    verifyTasks();
  }, []);

  const checkPermissions = async () => {
    const fg = await Location.getForegroundPermissionsAsync();
    const bg = await Location.getBackgroundPermissionsAsync();
    
    const granted = fg.granted && bg.granted;
    setHasPermission(granted);
    return granted;
  };

  const requestPermissions = async () => {
    console.log('🗺️ Starting permission request flow...');
    
    // 1. Ask for foreground first
    const fg = await Location.requestForegroundPermissionsAsync();
    if (!fg.granted) {
      console.warn('⚠️ Foreground location denied');
      Alert.alert('Permission Denied', 'Location is required to find stores.');
      return false;
    }

    // Small delay before next prompt for better UX
    await new Promise(resolve => setTimeout(resolve, 800));

    // 2. Ask for background
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (!bg.granted) {
      console.warn('⚠️ Background location denied');
      Alert.alert(
        'Background Access Required',
        'ZapRemind needs "Always" location access to wake up and notify you when you pass a store. Please enable "Always" in Settings.',
        [{ text: 'OK' }]
      );
      return false;
    }

    console.log('✅ All location permissions granted');
    setHasPermission(true);
    return true;
  };

  /**
   * Starts tracking significant location movements.
   */
  const startLocationSyncTask = async () => {
    if (!hasPermission) {
      const granted = await checkPermissions();
      if (!granted) return;
    }

    try {
      await Location.startLocationUpdatesAsync(LOCATION_SYNC_TASK_NAME, {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 100, // Move 100m before pinging server
        deferredUpdatesInterval: 60 * 1000, 
        showsBackgroundLocationIndicator: false,
        foregroundService: {
          notificationTitle: 'ZapRemind Tracking Active',
          notificationBody: 'Watching for nearby stores...',
          notificationColor: '#10B981',
        },
      });
      
      console.log('📡 Background location sync started');
      setIsTracking(true);
    } catch (err) {
      console.error('❌ Failed to start location sync:', err);
    }
  };

  /**
   * Registers OS-level geofence polygons
   */
  const registerGeofences = async (
    regions: { identifier: string; latitude: number; longitude: number; radius: number }[]
  ) => {
    if (!hasPermission) return;
    
    console.log(`🧭 Registering ${regions.length} geofences...`);
    await Location.stopGeofencingAsync(GEOFENCE_TASK_NAME);
    
    if (regions.length > 0) {
      await Location.startGeofencingAsync(GEOFENCE_TASK_NAME, regions);
    }
  };

  const verifyTasks = async () => {
    const running = await Location.hasStartedLocationUpdatesAsync(LOCATION_SYNC_TASK_NAME);
    setIsTracking(running);
  };

  return {
    hasPermission,
    isTracking,
    requestPermissions,
    startLocationSyncTask,
    registerGeofences,
    verifyTasks,
  };
}
