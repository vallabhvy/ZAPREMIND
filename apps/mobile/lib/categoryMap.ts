// Copy of the static category map from the backend to ensure offline auto-recognition works in the app.

const KEYWORD_CATEGORY_MAP: Array<{ keywords: RegExp; category: string }> = [
  { keywords: /\b(milk|bread|egg|cheese|butter|yogurt|juice|water|sugar|flour|rice|pasta|cereal|coffee|tea|oil|sauce|meat|chicken|fish|beef|pork|vegetable|fruit|apple|banana|orange|tomato|potato|onion|garlic|carrot|lettuce|salad|chocolate|biscuit|cookie|cake|snack|chip|crisp|soup|canned|frozen)\b/i, category: 'grocery' },
  { keywords: /\b(paracetamol|ibuprofen|aspirin|medicine|tablet|capsule|vitamin|supplement|bandage|plaster|antiseptic|cough|cold|flu|antibiotic|prescription|painkiller|allergy|antihistamine|thermometer)\b/i, category: 'pharmacy' },
  { keywords: /\b(shampoo|conditioner|soap|deodorant|toothbrush|toothpaste|razor|shaving|moisturiser|sunscreen|lotion|cream|face wash|cleanser|toner|serum|makeup|lipstick|mascara|foundation|perfume|cotton|pad|tampon|pad|tissue|toilet paper|diapers|nappy)\b/i, category: 'personal_care' },
  { keywords: /\b(detergent|washing|dishwash|bleach|cleaner|mop|broom|sponge|bin bag|garbage bag|light bulb|battery|candle|air freshener|cleaning|laundry|fabric softener|foil|cling film|parchment|kitchen roll|paper towel)\b/i, category: 'household' },
  { keywords: /\b(phone|charger|cable|hdmi|usb|battery pack|power bank|headphone|earphone|speaker|laptop|tablet|keyboard|mouse|adapter|screen|monitor)\b/i, category: 'electronics' },
  { keywords: /\b(shirt|trouser|jeans|dress|skirt|jacket|coat|shoe|boot|heel|sock|underwear|bra|hat|cap|scarf|glove|belt|bag|wallet|handbag|backpack)\b/i, category: 'fashion' },
  { keywords: /\b(nail|screw|bolt|nut|drill|hammer|wrench|spanner|paintbrush|paint|sandpaper|sealant|caulk|tape|duct tape|glue|tool|pliers)\b/i, category: 'hardware' },
  { keywords: /\b(pet food|dog food|cat food|kibble|litter|flea|collar|leash|treat|chew|toy|aquarium|bird seed)\b/i, category: 'pet' },
  { keywords: /\b(nail polish|eyeliner|eyeshadow|blush|highlighter|concealer|bronzer|lip gloss|brush|beauty)\b/i, category: 'beauty' },
];

export function inferCategory(itemName: string): string {
  const lower = itemName.toLowerCase();
  for (const { keywords, category } of KEYWORD_CATEGORY_MAP) {
    if (keywords.test(lower)) return category;
  }
  return 'other';
}

export function storeServesCategory(storeCategories: string[], itemCategory: string): boolean {
  return storeCategories.includes(itemCategory);
}
