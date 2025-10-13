// budget options (per-person daily rates in cents)
export const budgetOptions = [
  { id: '1', value: 'Any', label: 'Flexible budget (No limit)', icon: '', dailyRateCents: null },
  { id: '2', value: 'Budget', label: 'Budget-friendly ($50/day per person)', icon: '💰', dailyRateCents: 5000 },
  { id: '3', value: 'Moderate', label: 'Moderate pricing ($150/day per person)', icon: '💰💰', dailyRateCents: 15000 },
  { id: '4', value: 'Upscale', label: 'Upscale / Premium ($300/day per person)', icon: '💰💰💰', dailyRateCents: 30000 },
  { id: '5', value: 'Luxury', label: 'Luxury experience ($500/day per person)', icon: '💰💰💰💰', dailyRateCents: 50000 }
];
// travel style options - mapped 1:1 to backend AttractionCategory enum
export const travelStyles = [
  { id: 'CULTURE', label: 'Culture', icon: '🏛️' },
  { id: 'HISTORICAL', label: 'Historical Sites', icon: '🏺' },
  { id: 'NATURE', label: 'Nature', icon: '🏔️' },
  { id: 'ADVENTURE', label: 'Adventure', icon: '🧗' },
  { id: 'FOOD', label: 'Food & Drink', icon: '🍽️' },
  { id: 'SHOPPING', label: 'Shopping', icon: '🛍️' },
  { id: 'NIGHTLIFE', label: 'Nightlife', icon: '🌙' },
  { id: 'MUSEUM', label: 'Museums', icon: '🏛️' },
  { id: 'ENTERTAINMENT', label: 'Entertainment', icon: '🎭' },
  { id: 'SPORTS', label: 'Sports', icon: '⚽' },
  { id: 'ART', label: 'Art', icon: '🎨' }
];

// transportation options - mapped 1:1 to backend TravelMode enum (single-select)
export const transportationOptions = [
  { id: 'DRIVING', label: 'Rental Car', icon: '🚗' },
  { id: 'TRANSIT', label: 'Public Transit', icon: '🚇' },
  { id: 'WALKING', label: 'Walking', icon: '🚶‍♀️' },
  { id: 'BICYCLING', label: 'Bicycling', icon: '🚴' }
];

// travel pace options - mapped 1:1 to backend TravelPace enum (single-select)
export const travelPaceOptions = [
  { id: 'RELAXED', label: 'Relaxed (2 POIs/day)', icon: '🌴' },
  { id: 'MODERATE', label: 'Moderate (4 POIs/day)', icon: '🚶' },
  { id: 'PACKED', label: 'Packed (5 POIs/day)', icon: '🏃' }
];

// dietary options
export const dietaryOptions = [
  { id: 'none', label: 'None', icon: '✅' },
  { id: 'vegetarian', label: 'Vegetarian', icon: '🥬' },
  { id: 'vegan', label: 'Vegan', icon: '🌱' },
  { id: 'allergies', label: 'Allergies', icon: '⚠️' },
];