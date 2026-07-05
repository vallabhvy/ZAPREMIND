import * as SQLite from 'expo-sqlite';

/**
 * Offline SQLite Database for background geofencing tasks.
 * Background tasks cannot reliably await network requests or use React state (like Zustand),
 * so we sync active lists, items, and cached stores into SQLite.
 */
const db = SQLite.openDatabaseSync('zapremind.db');

// Initialize schema
db.execSync(`
  CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT,
    status TEXT NOT NULL,
    preferred_store_id TEXT,
    snoozed_until TEXT
  );

  CREATE TABLE IF NOT EXISTS stores (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    categories TEXT NOT NULL -- JSON array string
  );
`);

/**
 * Sync an array of active items from the server into the local SQLite cache.
 */
export function syncItemsToSQLite(items: any[]) {
  db.withTransactionSync(() => {
    // Clear old items first (simplest sync strategy)
    db.runSync('DELETE FROM items');
    
    for (const item of items) {
      if (item.status === 'archived' || item.status === 'bought') continue;
      
      db.runSync(
        'INSERT INTO items (id, name, category, status, preferred_store_id, snoozed_until) VALUES (?, ?, ?, ?, ?, ?)',
        item.id,
        item.name,
        item.category || '',
        item.status,
        item.preferred_store_id || null,
        item.snoozed_until || null
      );
    }
  });
}

/**
 * Sync an array of nearby stores from the server into the local SQLite cache.
 */
export function syncStoresToSQLite(stores: any[]) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM stores');
    
    for (const store of stores) {
      db.runSync(
        'INSERT INTO stores (id, name, lat, lng, categories) VALUES (?, ?, ?, ?, ?)',
        store.id,
        store.name,
        // PostGIS POINT(lng lat) parsing
        // Real parsing should handle the WKT format properly, mocking here for scaffolding
        store.location ? parseFloat(store.location.split(' ')[1]) : 0, 
        store.location ? parseFloat(store.location.split(' ')[0].replace('POINT(', '')) : 0,
        JSON.stringify(store.item_categories || [])
      );
    }
  });
}

/**
 * Read active items directly from SQLite (synchronously).
 * Called by the background geofence task.
 */
export function getActiveItems(): any[] {
  return db.getAllSync('SELECT * FROM items WHERE status = "active" OR (status = "snoozed" AND snoozed_until < datetime("now"))');
}

/**
 * Empty the database on logout.
 */
export function clearSQLiteCache() {
  db.execSync('DELETE FROM items; DELETE FROM stores;');
}
