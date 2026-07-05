/**
 * Category Map — static mapping between Google Places types and ZapRemind item categories.
 * Also provides keyword-based item auto-categorisation.
 */

// ── Google Places types → ZapRemind item categories ───────────────────────────
const PLACES_TYPE_TO_CATEGORIES: Record<string, string[]> = {
  grocery_or_supermarket: ['grocery', 'personal_care', 'household', 'pharmacy'],
  supermarket: ['grocery', 'personal_care', 'household', 'pharmacy'],
  convenience_store: ['grocery', 'personal_care', 'household'],
  food: ['grocery'],
  bakery: ['grocery'],
  meal_takeaway: ['grocery'],
  pharmacy: ['pharmacy', 'personal_care'],
  drugstore: ['pharmacy', 'personal_care'],
  clothing_store: ['fashion'],
  shoe_store: ['fashion'],
  department_store: ['fashion', 'grocery', 'electronics', 'household', 'personal_care'],
  electronics_store: ['electronics'],
  hardware_store: ['hardware', 'household'],
  home_goods_store: ['household', 'hardware'],
  furniture_store: ['household'],
  pet_store: ['pet'],
  beauty_salon: ['beauty', 'personal_care'],
  hair_care: ['beauty', 'personal_care'],
  health: ['pharmacy', 'personal_care'],
  hospital: ['pharmacy'],
  florist: ['household'],
  book_store: ['other'],
  jewelry_store: ['fashion'],
  liquor_store: ['grocery'],
  shopping_mall: ['fashion', 'electronics', 'household', 'grocery', 'personal_care'],
};

/**
 * Convert Google Places types array into ZapRemind item categories (deduplicated).
 */
export function googleTypesToItemCategories(types: string[]): string[] {
  const categories = new Set<string>();
  for (const type of types) {
    const cats = PLACES_TYPE_TO_CATEGORIES[type] ?? [];
    cats.forEach((c) => categories.add(c));
  }
  return Array.from(categories);
}

// ── Item keyword → category ───────────────────────────────────────────────────
const KEYWORD_CATEGORY_MAP: Array<{ keywords: RegExp; category: string }> = [
  // Grocery
  { keywords: /\b(milk|bread|egg|cheese|butter|yogurt|juice|water|sugar|flour|rice|pasta|cereal|coffee|tea|oil|sauce|jam|honey|salt|pepper|spice|herb|meat|chicken|fish|beef|pork|vegetable|fruit|apple|banana|orange|tomato|potato|onion|garlic|carrot|lettuce|salad|chocolate|biscuit|cookie|cake|snack|chip|crisp|soup|canned|frozen)/i,
    category: 'grocery' },
  // Pharmacy
  { keywords: /\b(paracetamol|ibuprofen|aspirin|medicine|tablet|capsule|vitamin|supplement|bandage|plaster|antiseptic|cough|cold|flu|antibiotic|prescription|painkiller|allergy|antihistamine|thermometer)/i,
    category: 'pharmacy' },
  // Personal care
  { keywords: /\b(shampoo|conditioner|soap|deodorant|toothbrush|toothpaste|razor|shaving|moisturiser|moisturizer|sunscreen|lotion|cream|face wash|cleanser|toner|serum|makeup|lipstick|mascara|foundation|perfume|cologne|cotton|pad|tampon|pad|tissue|toilet paper|toilet roll|diapers|nappy)/i,
    category: 'personal_care' },
  // Household
  { keywords: /\b(detergent|washing|dishwash|bleach|cleaner|mop|broom|sponge|bin bag|garbage bag|light bulb|battery|candle|air freshener|cleaning|laundry|fabric softener|foil|cling film|parchment|kitchen roll|paper towel)/i,
    category: 'household' },
  // Electronics
  { keywords: /\b(phone|charger|cable|hdmi|usb|battery pack|power bank|headphone|earphone|speaker|laptop|tablet|keyboard|mouse|adapter|screen|monitor)\b/i, category: 'electronics' },
  { keywords: /\b(shirt|trouser|jeans|dress|skirt|jacket|coat|shoe|boot|heel|sock|underwear|bra|hat|cap|scarf|glove|belt|bag|wallet|handbag|backpack)\b/i, category: 'fashion' },
  { keywords: /\b(nail|screw|bolt|nut|drill|hammer|wrench|spanner|paintbrush|paint|sandpaper|sealant|caulk|tape|duct tape|glue|tool|pliers)\b/i, category: 'hardware' },
  // Pet
  { keywords: /\b(pet food|dog food|cat food|kibble|litter|flea|collar|leash|treat|chew|toy|aquarium|bird seed)\b/i, category: 'pet' },
  // Beauty
  { keywords: /\b(nail polish|nail varnish|eyeliner|eyeshadow|blush|highlighter|concealer|bronzer|lip gloss|brush|beauty)\b/i, category: 'beauty' },
];

/**
 * ZapRemind uses these mappings to automatically categorize items
 * based on Google Places types or item name keywords.
 */
export function inferCategory(itemName: string): string {
  const lower = itemName.toLowerCase();
  for (const { keywords, category } of KEYWORD_CATEGORY_MAP) {
    if (keywords.test(lower)) return category;
  }
  return 'other';
}

/**
 * Check if a store's item_categories array matches any of the given item categories.
 */
export function storeServesCategory(
  storeCategories: string[],
  itemCategory: string
): boolean {
  return storeCategories.includes(itemCategory);
}
