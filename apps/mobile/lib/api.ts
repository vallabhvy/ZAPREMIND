import { supabase } from './supabase';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

/**
 * Helper to fetch with the current Supabase session JWT
 */
async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  console.log(`📡 Requesting: ${endpoint} | Method: ${options.method || 'GET'}`);
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session?.access_token) {
    console.warn('❌ Auth failed: No session token');
    throw new Error('Not authenticated');
  }

  try {
    const res = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        ...options.headers,
      },
    });

    const json = await res.json();
    if (!res.ok) {
      console.error(`❌ API Error (${endpoint}):`, json.error || res.status);
      throw new Error(json.error || `Request failed with status ${res.status}`);
    }

    console.log(`✅ API Success (${endpoint}):`, json);
    return json;
  } catch (error) {
    console.error(`🚨 Fetch failed (${endpoint}):`, error);
    throw error;
  }
}

/**
 * Typed API Client mapping to backend routes
 */
export const api = {
  // Lists
  getLists: async () => {
    const res = await fetchWithAuth('/lists');
    return res.lists;
  },
  
  createList: async (name: string) => {
    const res = await fetchWithAuth('/lists', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    return res.list;
  },

  // Items
  getItems: async (listId: string) => {
    const res = await fetchWithAuth(`/items/lists/${listId}/items`);
    return res.items;
  },

  addItem: async (listId: string, item: { name: string, category?: string, preferred_store_id?: string }) => {
    const res = await fetchWithAuth(`/items/lists/${listId}/items`, {
      method: 'POST',
      body: JSON.stringify(item),
    });
    return res.item;
  },

  updateItem: async (itemId: string, updates: Record<string, any>) => {
    const res = await fetchWithAuth(`/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return res.item;
  },

  deleteItem: async (itemId: string) => {
    await fetchWithAuth(`/items/${itemId}`, { method: 'DELETE' });
  },

  // Stores
  getNearbyStores: async (lat: number, lng: number, radius = 500) => {
    const res = await fetchWithAuth(`/stores/nearby?lat=${lat}&lng=${lng}&radius=${radius}`);
    return res.stores;
  },

  createCustomStore: async (store: { name: string, lat: number, lng: number, item_categories?: string[] }) => {
    const res = await fetchWithAuth('/stores', {
      method: 'POST',
      body: JSON.stringify(store),
    });
    return res.store;
  },

  // Location
  pingLocation: async (latitude: number, longitude: number) => {
    await fetchWithAuth('/location/update', {
      method: 'POST',
      body: JSON.stringify({ latitude, longitude, timestamp: Date.now() }),
    });
  },

  // Notifications
  getNotifications: async () => {
    const res = await fetchWithAuth('/notifications');
    return res.notifications;
  },
  
  actionNotification: async (id: string, action: string) => {
    await fetchWithAuth(`/notifications/${id}/action`, {
      method: 'PATCH',
      body: JSON.stringify({ action })
    });
  }
};
