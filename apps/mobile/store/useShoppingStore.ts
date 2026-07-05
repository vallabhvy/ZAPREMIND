import { create } from 'zustand';
import { api } from '../lib/api';

export type Status = 'active' | 'snoozed' | 'bought' | 'archived';

export interface Item {
  id: string;
  list_id: string;
  name: string;
  category?: string;
  status: Status;
  preferred_store_id?: string | null;
  snoozed_until?: string | null;
}

export interface List {
  id: string;
  name: string;
}

interface ShoppingState {
  lists: List[];
  items: Item[];
  activeListId: string | null;
  isLoading: boolean;
  
  // Actions
  fetchLists: () => Promise<void>;
  fetchItems: (listId: string) => Promise<void>;
  addItem: (payload: { name: string, category?: string, preferred_store_id?: string }) => Promise<void>;
  toggleItemStatus: (itemId: string, newStatus: Status) => Promise<void>;
  deleteItem: (itemId: string) => Promise<void>;
}

export const useShoppingStore = create<ShoppingState>((set, get) => ({
  lists: [],
  items: [],
  activeListId: null,
  isLoading: false,

  fetchLists: async () => {
    set({ isLoading: true });
    try {
      let lists = await api.getLists();
      
      // If no lists exist (new user), create a default one
      if (lists.length === 0) {
        console.log('📝 No lists found, creating default...');
        const newList = await api.createList('My Items');
        lists = [newList];
      }
      
      set({ lists, isLoading: false });
      
      if (lists.length > 0) {
        set({ activeListId: lists[0].id });
        await get().fetchItems(lists[0].id);
      }
    } catch (error) {
      console.error('❌ Failed to fetch/create lists:', error);
      set({ isLoading: false });
    }
  },

  fetchItems: async (listId: string) => {
    set({ isLoading: true, activeListId: listId });
    try {
      const items = await api.getItems(listId);
      set({ items, isLoading: false });
    } catch (error) {
      console.error('❌ Failed to fetch items:', error); // Added console.error for fetchItems
      set({ isLoading: false });
    }
  },

  addItem: async ({ name, category, preferred_store_id }) => {
    const listId = get().activeListId;
    console.log('📝 Attempting to add item:', { name, category, preferred_store_id, listId });
    
    if (!listId) {
      console.warn('⚠️ Cannot add item: No activeListId');
      return;
    }
    
    // Optimistic update
    const tempId = `temp-${Date.now()}`;
    const tempItem: Item = { 
      id: tempId, 
      list_id: listId, 
      name, 
      category, 
      status: 'active',
      preferred_store_id: preferred_store_id || null
    };
    set(state => ({ items: [tempItem, ...state.items] }));

    try {
      const realItem = await api.addItem(listId, { name, category, preferred_store_id });
      console.log('✅ Item added successfully:', realItem);
      set(state => ({
        items: state.items.map(i => i.id === tempId ? realItem : i)
      }));
    } catch (error) {
      console.error('❌ Failed to add item:', error);
      // Revert on failure
      set(state => ({ items: state.items.filter(i => i.id !== tempId) }));
    }
  },

  toggleItemStatus: async (itemId: string, newStatus: Status) => {
    const oldItems = get().items;
    
    // Optimistic update
    set(state => ({
      items: state.items.map(i => i.id === itemId ? { ...i, status: newStatus } : i)
    }));

    try {
      await api.updateItem(itemId, { status: newStatus });
    } catch {
      // Revert
      set({ items: oldItems });
    }
  },

  deleteItem: async (itemId: string) => {
    const oldItems = get().items;
    set(state => ({ items: state.items.filter(i => i.id !== itemId) }));
    try {
      await api.deleteItem(itemId);
    } catch {
      set({ items: oldItems });
    }
  }
}));
