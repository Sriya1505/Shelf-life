/**
 * Seed data. Item expiry dates are offsets (days from "today") so the demo
 * always looks the same whenever you run it.
 */

const DEMO_PASSWORD = 'Password123!';
const DEMO_INVITE_CODE = 'DEMO42';

const users = [
  { key: 'aarav', name: 'Aarav', email: 'aarav@shelflife.dev', role: 'owner' },
  { key: 'priya', name: 'Priya', email: 'priya@shelflife.dev', role: 'member' },
  { key: 'rohan', name: 'Rohan', email: 'rohan@shelflife.dev', role: 'member' },
];

// [name, category, quantity, unit, location, ownerKey, expiresInDays, extras]
const items = [
  ['Milk', 'Dairy', 1, 'l', 'fridge', 'aarav', 1],
  ['Eggs', 'Dairy', 1, 'dozen', 'fridge', 'priya', 6],
  ['Paneer', 'Dairy', 200, 'g', 'fridge', 'rohan', 2, { claimedBy: 'priya' }],
  ['Spinach', 'Produce', 250, 'g', 'fridge', 'aarav', 1, { isShared: true }],
  ['Tomatoes', 'Produce', 1, 'kg', 'fridge', 'priya', 4],
  ['Onions', 'Produce', 2, 'kg', 'shelf', 'rohan', 20],
  ['Bread', 'Bakery', 1, 'pack', 'shelf', 'aarav', 2],
  ['Butter', 'Dairy', 100, 'g', 'fridge', 'priya', 30],
  ['Curd', 'Dairy', 400, 'g', 'fridge', 'rohan', 0],
  ['Chicken breast', 'Meat', 500, 'g', 'fridge', 'aarav', 3],
  ['Basmati rice', 'Grains', 5, 'kg', 'shelf', 'priya', 180],
  ['Potatoes', 'Produce', 2, 'kg', 'shelf', 'rohan', 14],
  ['Cheese slices', 'Dairy', 1, 'pack', 'fridge', 'aarav', 10],
  ['Bananas', 'Produce', 6, 'pcs', 'shelf', 'priya', 1, { isShared: true }],
  ['Apples', 'Produce', 4, 'pcs', 'fridge', 'rohan', 9],
  ['Coriander', 'Produce', 1, 'pack', 'fridge', 'aarav', -1],
  ['Green chillies', 'Produce', 100, 'g', 'fridge', 'priya', 5],
  ['Frozen peas', 'Frozen', 500, 'g', 'freezer', 'rohan', 90],
  ['Ginger', 'Produce', 100, 'g', 'fridge', 'aarav', 12],
  ['Garlic', 'Produce', 200, 'g', 'shelf', 'priya', 25],
  ['Pasta', 'Grains', 500, 'g', 'shelf', 'rohan', 120],
  ['Lemons', 'Produce', 4, 'pcs', 'fridge', 'aarav', -2],
  ['Mushrooms', 'Produce', 200, 'g', 'fridge', 'priya', 2, { claimedBy: 'aarav' }],
  ['Capsicum', 'Produce', 3, 'pcs', 'fridge', 'rohan', 3],
  ['Orange juice', 'Beverages', 1, 'l', 'fridge', 'aarav', 7],
];

// Already-consumed items this month, so the waste report has something to show.
// [name, category, ownerKey, status, consumedByKey, rescued, daysAgo]
const history = [
  ['Yogurt cups', 'Dairy', 'priya', 'Eaten', 'aarav', true, 2],
  ['Leftover dal', 'Other', 'rohan', 'Eaten', 'rohan', true, 3],
  ['Strawberries', 'Produce', 'aarav', 'Wasted', 'aarav', false, 4],
  ['Brown bread', 'Bakery', 'priya', 'Eaten', 'priya', false, 5],
  ['Lettuce', 'Produce', 'rohan', 'Wasted', 'rohan', false, 6],
  ['Cream', 'Dairy', 'aarav', 'Wasted', 'aarav', false, 7],
  ['Grapes', 'Produce', 'priya', 'Eaten', 'priya', true, 1],
  ['Chicken curry', 'Meat', 'aarav', 'Eaten', 'priya', true, 2],
];

const recipes = [
  {
    title: 'Masala Omelette',
    ingredients: ['egg', 'onion', 'tomato', 'chilli', 'coriander'],
    steps: ['Whisk eggs with salt.', 'Add chopped onion, tomato, chilli.', 'Cook on a hot pan, fold, serve.'],
    prepTime: 10,
    tags: ['breakfast', 'quick', 'vegetarian'],
  },
  {
    title: 'Palak Paneer',
    ingredients: ['spinach', 'paneer', 'onion', 'tomato', 'garlic', 'ginger'],
    steps: ['Blanch and blend spinach.', 'Sauté onion, ginger, garlic, tomato.', 'Add purée and paneer cubes; simmer 5 min.'],
    prepTime: 35,
    tags: ['dinner', 'vegetarian'],
  },
  {
    title: 'Tomato Rice',
    ingredients: ['rice', 'tomato', 'onion', 'garlic', 'coriander'],
    steps: ['Cook rice.', 'Make a tomato-onion masala.', 'Toss rice through, garnish with coriander.'],
    prepTime: 25,
    tags: ['lunch', 'vegetarian'],
  },
  {
    title: 'Banana Smoothie',
    ingredients: ['banana', 'milk', 'curd', 'honey'],
    steps: ['Blend everything until smooth.', 'Serve cold.'],
    prepTime: 5,
    tags: ['breakfast', 'quick', 'drink'],
  },
  {
    title: 'French Toast',
    ingredients: ['bread', 'egg', 'milk', 'butter'],
    steps: ['Whisk egg and milk.', 'Dip bread slices.', 'Fry in butter until golden.'],
    prepTime: 15,
    tags: ['breakfast'],
  },
  {
    title: 'Aloo Matar',
    ingredients: ['potato', 'pea', 'onion', 'tomato', 'ginger'],
    steps: ['Sauté onion, ginger, tomato with spices.', 'Add cubed potato and peas with water.', 'Simmer until potatoes are soft.'],
    prepTime: 30,
    tags: ['dinner', 'vegetarian'],
  },
  {
    title: 'Chicken Stir-fry',
    ingredients: ['chicken', 'capsicum', 'onion', 'garlic', 'soy sauce'],
    steps: ['Slice chicken and veg.', 'Stir-fry chicken on high heat.', 'Add veg, garlic, soy sauce; toss 2 min.'],
    prepTime: 25,
    tags: ['dinner', 'high-protein'],
  },
  {
    title: 'Creamy Mushroom Pasta',
    ingredients: ['pasta', 'mushroom', 'garlic', 'cheese', 'butter', 'milk'],
    steps: ['Boil pasta.', 'Sauté mushrooms and garlic in butter.', 'Add milk and cheese, toss with pasta.'],
    prepTime: 25,
    tags: ['dinner', 'vegetarian'],
  },
  {
    title: 'Cheese Toast',
    ingredients: ['bread', 'cheese', 'butter', 'capsicum'],
    steps: ['Butter the bread.', 'Top with cheese and capsicum.', 'Toast until melted.'],
    prepTime: 10,
    tags: ['snack', 'quick', 'vegetarian'],
  },
  {
    title: 'Lemon Rice',
    ingredients: ['rice', 'lemon', 'peanut', 'chilli', 'coriander'],
    steps: ['Temper peanuts and chilli in oil.', 'Mix with cooked rice and lemon juice.', 'Garnish with coriander.'],
    prepTime: 20,
    tags: ['lunch', 'vegan'],
  },
  {
    title: 'Cucumber Raita',
    ingredients: ['curd', 'cucumber', 'coriander'],
    steps: ['Grate cucumber.', 'Mix into whisked curd with salt and cumin.', 'Garnish and chill.'],
    prepTime: 5,
    tags: ['side', 'quick', 'vegetarian'],
  },
  {
    title: 'Apple Cinnamon Oats',
    ingredients: ['oats', 'apple', 'milk', 'honey'],
    steps: ['Simmer oats in milk.', 'Stir in diced apple and cinnamon.', 'Drizzle honey.'],
    prepTime: 10,
    tags: ['breakfast', 'vegetarian'],
  },
];

module.exports = { DEMO_PASSWORD, DEMO_INVITE_CODE, users, items, history, recipes };
