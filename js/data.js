/* Static data: exercise library, workout templates, meals, tips. */

// equip: gym = barbell / machine / cable, db = dumbbells (+ bench), bw = bodyweight
// [id, name, pattern, muscle group, equip, cue, timed?]
const EXERCISES = [
  ['bench', 'Barbell Bench Press', 'hpush', 'Chest', 'gym', 'Shoulder blades pinched, feet planted. Lower the bar to mid-chest and press up and slightly back.'],
  ['dbbench', 'Dumbbell Bench Press', 'hpush', 'Chest', 'db', 'Lower the dumbbells beside your chest with elbows about 45° from your torso, then press up.'],
  ['pushup', 'Push-Up', 'hpush', 'Chest', 'bw', 'Body in one straight line, chest to just above the floor. Elevate your hands to make it easier.'],
  ['inclbench', 'Incline Barbell Press', 'incline', 'Chest', 'gym', 'Bench at 30°. Lower the bar to your upper chest and press straight up.'],
  ['incldb', 'Incline Dumbbell Press', 'incline', 'Chest', 'db', 'Bench at 30°. Press the dumbbells up over your upper chest without clanking them together.'],
  ['declpushup', 'Feet-Elevated Push-Up', 'incline', 'Chest', 'bw', 'Feet on a chair or step, hands on the floor. Keep your hips from sagging.'],
  ['ohp', 'Overhead Barbell Press', 'vpush', 'Shoulders', 'gym', 'Squeeze glutes, ribs down. Press the bar from your collarbone to straight overhead.'],
  ['dbpress', 'Dumbbell Shoulder Press', 'vpush', 'Shoulders', 'db', 'Seated or standing. Press from ear height to overhead without arching your lower back.'],
  ['pike', 'Pike Push-Up', 'vpush', 'Shoulders', 'bw', 'Hips high in an inverted V. Lower the top of your head toward the floor between your hands.'],
  ['cablefly', 'Cable Fly', 'chestfly', 'Chest', 'gym', 'Slight bend in the elbows, hug a big tree. Pause when your hands meet.'],
  ['dbfly', 'Dumbbell Fly', 'chestfly', 'Chest', 'db', 'Open your arms wide with soft elbows until you feel a chest stretch, then squeeze back up.'],
  ['widepushup', 'Wide Push-Up', 'chestfly', 'Chest', 'bw', 'Hands wider than shoulders. Slow on the way down, about 3 seconds.'],
  ['latraise', 'Dumbbell Lateral Raise', 'lateral', 'Shoulders', 'db', 'Raise to shoulder height leading with the elbows. Light weight, no swinging.'],
  ['cablelat', 'Cable Lateral Raise', 'lateral', 'Shoulders', 'gym', 'Cable at the lowest setting, raise across your body out to shoulder height.'],
  ['yraise', 'Prone Y Raise', 'lateral', 'Shoulders', 'bw', 'Lie face down, arms in a Y shape. Lift your arms off the floor with thumbs up and pause.'],
  ['pushdown', 'Cable Triceps Pushdown', 'triceps', 'Arms', 'gym', 'Elbows pinned at your sides. Straighten your arms fully and control the return.'],
  ['ohext', 'Dumbbell Overhead Extension', 'triceps', 'Arms', 'db', 'One dumbbell in both hands behind your head. Keep elbows pointing up as you extend.'],
  ['diamond', 'Diamond Push-Up', 'triceps', 'Arms', 'bw', 'Hands close together under your chest, elbows brushing your ribs.'],
  ['benchdip', 'Bench Dip', 'triceps', 'Arms', 'bw', 'Hands on a chair behind you. Lower until elbows reach about 90°, then press up.'],
  ['bbrow', 'Barbell Row', 'hpull', 'Back', 'gym', 'Hinge to about 45°, flat back. Pull the bar to your lower ribs and lower with control.'],
  ['cablerow', 'Seated Cable Row', 'hpull', 'Back', 'gym', 'Sit tall. Pull the handle to your belly button, squeeze your shoulder blades together.'],
  ['dbrow', 'One-Arm Dumbbell Row', 'hpull', 'Back', 'db', 'Hand and knee on a bench. Pull the dumbbell to your hip, not your shoulder.'],
  ['invrow', 'Inverted Row', 'hpull', 'Back', 'bw', 'Under a sturdy table or low bar. Body straight, pull your chest to the edge.'],
  ['towelrow', 'Towel Door Row', 'hpull', 'Back', 'bw', 'Loop a towel around a closed door handle, lean back and row yourself up.'],
  ['pulldown', 'Lat Pulldown', 'vpull', 'Back', 'gym', 'Pull the bar to your upper chest, driving elbows down. No leaning way back.'],
  ['pullup', 'Pull-Up', 'vpull', 'Back', 'bw', 'Needs a bar. Start from a dead hang and pull your chin over. Use a band or do slow negatives if needed.'],
  ['pullover', 'Dumbbell Pullover', 'vpull', 'Back', 'db', 'Lie on a bench, lower one dumbbell behind your head with slightly bent arms, then pull it back over your chest.'],
  ['facepull', 'Face Pull', 'reardelt', 'Shoulders', 'gym', 'Rope at face height. Pull toward your eyes, elbows high, hands apart.'],
  ['revfly', 'Dumbbell Reverse Fly', 'reardelt', 'Shoulders', 'db', 'Hinge forward, raise the dumbbells out to the sides with soft elbows.'],
  ['traise', 'Prone T Raise', 'reardelt', 'Shoulders', 'bw', 'Lie face down, arms straight out to the sides. Lift and squeeze your shoulder blades.'],
  ['bbcurl', 'Barbell Curl', 'biceps', 'Arms', 'gym', 'Elbows by your sides, no rocking. Lower slowly.'],
  ['dbcurl', 'Dumbbell Curl', 'biceps', 'Arms', 'db', 'Turn your palms up as you curl. Full stretch at the bottom.'],
  ['hammer', 'Hammer Curl', 'biceps', 'Arms', 'db', 'Palms facing each other the whole way up and down.'],
  ['packcurl', 'Backpack Curl', 'biceps', 'Arms', 'bw', 'Load a backpack with books and curl it by the top handle or straps.'],
  ['squat', 'Barbell Back Squat', 'squat', 'Legs', 'gym', 'Brace, sit down between your hips, knees tracking over toes. Thighs to at least parallel.'],
  ['legpress', 'Leg Press', 'squat', 'Legs', 'gym', 'Feet shoulder width. Lower until knees reach about 90° and keep your lower back on the pad.'],
  ['goblet', 'Goblet Squat', 'squat', 'Legs', 'db', 'Hold one dumbbell at your chest. Elbows inside knees at the bottom, chest tall.'],
  ['bwsquat', 'Bodyweight Squat', 'squat', 'Legs', 'bw', 'Arms forward for balance. Slow down, 3 seconds, and stand up fast.'],
  ['jumpsquat', 'Tempo Split Squat', 'squat', 'Legs', 'bw', 'Staggered stance, lower for 3 seconds until the back knee nearly touches. Reps are per leg.'],
  ['rdl', 'Romanian Deadlift', 'hinge', 'Legs', 'gym', 'Soft knees, push your hips back and slide the bar down your thighs. Stop when your hamstrings are stretched.'],
  ['deadlift', 'Deadlift', 'hinge', 'Legs', 'gym', 'Bar over mid-foot, flat back, push the floor away. Stand tall without leaning back.'],
  ['dbrdl', 'Dumbbell Romanian Deadlift', 'hinge', 'Legs', 'db', 'Dumbbells close to your legs, hips back, flat back. Squeeze glutes to stand.'],
  ['slrdl', 'Single-Leg Romanian Deadlift', 'hinge', 'Legs', 'bw', 'Balance on one leg and hinge forward as the other leg reaches back. Reps are per leg.'],
  ['walklunge', 'Dumbbell Walking Lunge', 'lunge', 'Legs', 'db', 'Long steps, back knee nearly touches the floor. Reps are per leg.'],
  ['bulgarian', 'Bulgarian Split Squat', 'lunge', 'Legs', 'db', 'Back foot on a bench. Lower straight down with most of your weight on the front leg. Reps are per leg.'],
  ['revlunge', 'Reverse Lunge', 'lunge', 'Legs', 'bw', 'Step back, drop the back knee, push through the front heel to stand. Reps are per leg.'],
  ['stepup', 'Step-Up', 'lunge', 'Legs', 'bw', 'Use a sturdy chair or step. Drive through the top foot and lower slowly. Reps are per leg.'],
  ['legcurl', 'Leg Curl', 'legcurl', 'Legs', 'gym', 'Curl the pad all the way in, pause, and lower for 2–3 seconds.'],
  ['slidecurl', 'Sliding Leg Curl', 'legcurl', 'Legs', 'bw', 'Lie on your back with heels on a towel on a smooth floor. Bridge up and drag your heels toward you.'],
  ['legext', 'Leg Extension', 'quadiso', 'Legs', 'gym', 'Straighten your knees fully and squeeze your quads for a second at the top.'],
  ['heelgoblet', 'Heel-Elevated Goblet Squat', 'quadiso', 'Legs', 'db', 'Heels on a plate or book, torso upright, knees travel forward.'],
  ['wallsit', 'Wall Sit', 'quadiso', 'Legs', 'bw', 'Back flat on a wall, thighs parallel to the floor. Hold.', true],
  ['calfmachine', 'Standing Calf Raise', 'calves', 'Legs', 'gym', 'Full stretch at the bottom, pause for a second at the top.'],
  ['dbcalf', 'Dumbbell Calf Raise', 'calves', 'Legs', 'db', 'Stand on a step edge holding dumbbells. Slow and full range.'],
  ['slcalf', 'Single-Leg Calf Raise', 'calves', 'Legs', 'bw', 'On a step, one leg at a time, holding something for balance. Reps are per leg.'],
  ['hipthrust', 'Barbell Hip Thrust', 'glute', 'Glutes', 'gym', 'Upper back on a bench, bar over your hips. Drive up until your torso is level, chin tucked.'],
  ['dbthrust', 'Dumbbell Hip Thrust', 'glute', 'Glutes', 'db', 'Upper back on a bench or sofa, dumbbell on your hips. Squeeze hard at the top.'],
  ['bridge', 'Glute Bridge', 'glute', 'Glutes', 'bw', 'Lie on your back, feet flat. Lift your hips and hold for 2 seconds at the top.'],
  ['kneeraise', 'Hanging Knee Raise', 'core', 'Core', 'gym', 'Hang from a bar and curl your knees toward your chest without swinging.'],
  ['cablecrunch', 'Cable Crunch', 'core', 'Core', 'gym', 'Kneel under a high cable and curl your ribs toward your hips.'],
  ['plank', 'Plank', 'core', 'Core', 'bw', 'Elbows under shoulders, glutes squeezed, body in a straight line. Hold.', true],
  ['deadbug', 'Dead Bug', 'core', 'Core', 'bw', 'On your back, lower the opposite arm and leg while your lower back stays pressed into the floor.'],
  ['bicycle', 'Bicycle Crunch', 'core', 'Core', 'bw', 'Slow and controlled, opposite elbow toward opposite knee.'],
  ['sideplank', 'Side Plank', 'core', 'Core', 'bw', 'Elbow under shoulder, hips high. Hold each side.', true],
].map(([id, name, pattern, muscle, equip, cue, timed]) => ({ id, name, pattern, muscle, equip, cue, timed: !!timed }));

const EX = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
const COMPOUND = new Set(['hpush', 'incline', 'vpush', 'hpull', 'vpull', 'squat', 'hinge', 'lunge', 'glute']);

// Each slot is "pattern:variant". Variant rotates through the available exercises.
const TEMPLATES = {
  fullA: ['Full Body A', 'squat:0 hpush:0 hpull:0 lateral:0 legcurl:0 core:0'],
  fullB: ['Full Body B', 'hinge:0 vpush:0 vpull:0 lunge:0 triceps:0 biceps:0'],
  fullC: ['Full Body C', 'squat:1 incline:0 hpull:1 glute:0 reardelt:0 core:1'],
  upperA: ['Upper Body A', 'hpush:0 hpull:0 vpush:0 vpull:0 biceps:0 triceps:0'],
  lowerA: ['Lower Body A', 'squat:0 hinge:0 lunge:0 legcurl:0 calves:0 core:0'],
  upperB: ['Upper Body B', 'incline:0 vpull:1 vpush:1 hpull:1 lateral:0 biceps:1 triceps:1'],
  lowerB: ['Lower Body B', 'hinge:1 squat:1 glute:0 quadiso:0 calves:0 core:1'],
  push: ['Push', 'hpush:0 vpush:0 incline:0 lateral:0 triceps:0 chestfly:0'],
  pull: ['Pull', 'vpull:0 hpull:0 hpull:1 reardelt:0 biceps:0 biceps:1'],
  legs: ['Legs', 'squat:0 hinge:0 lunge:0 legcurl:0 calves:0 core:0'],
  push2: ['Push B', 'incline:1 vpush:1 hpush:1 lateral:1 triceps:1 chestfly:1'],
  pull2: ['Pull B', 'hpull:1 vpull:1 hpull:2 reardelt:1 biceps:1 biceps:2'],
  legs2: ['Legs B', 'hinge:1 squat:1 glute:0 quadiso:0 calves:1 core:1'],
};

const SPLITS = {
  2: { name: 'Full Body ×2', days: ['fullA', 'fullB'], weekdays: [0, 3] },
  3: { name: 'Full Body ×3', days: ['fullA', 'fullB', 'fullC'], weekdays: [0, 2, 4] },
  4: { name: 'Upper / Lower', days: ['upperA', 'lowerA', 'upperB', 'lowerB'], weekdays: [0, 1, 3, 4] },
  5: { name: 'Push / Pull / Legs + Upper / Lower', days: ['push', 'pull', 'legs', 'upperB', 'lowerB'], weekdays: [0, 1, 2, 4, 5] },
  6: { name: 'Push / Pull / Legs ×2', days: ['push', 'pull', 'legs', 'push2', 'pull2', 'legs2'], weekdays: [0, 1, 2, 3, 4, 5] },
};

// cat: vegan ⊂ veg ⊂ fish ⊂ meat (what the meal contains at most)
// [id, name, type, cat, protein g, carbs g, fat g, ingredients, how]
const MEALS = [
  ['oats', 'Overnight oats with berries & chia', 'breakfast', 'vegan', 15, 62, 12, 'Rolled oats, soy or oat milk, chia seeds, mixed berries, maple syrup', 'Stir everything together the night before and chill. Top with berries.'],
  ['tofuscramble', 'Tofu scramble on toast', 'breakfast', 'vegan', 26, 34, 17, 'Firm tofu, turmeric, spinach, tomato, wholegrain toast, olive oil', 'Crumble tofu into a hot pan with turmeric, wilt in the spinach, serve on toast.'],
  ['pbsmoothie', 'Peanut butter banana protein smoothie', 'breakfast', 'vegan', 30, 50, 14, 'Banana, peanut butter, plant protein powder, soy milk, oats', 'Blend until smooth. Add ice if you like it thick.'],
  ['parfait', 'Greek yogurt parfait with granola', 'breakfast', 'veg', 26, 46, 10, 'Greek yogurt, granola, berries, honey', 'Layer yogurt, fruit and granola in a bowl or jar.'],
  ['omelette', 'Veggie omelette with toast', 'breakfast', 'veg', 28, 28, 22, '3 eggs, peppers, mushrooms, spinach, cheese, wholegrain toast', 'Soften the veg, pour over beaten eggs, fold with cheese.'],
  ['pancakes', 'Banana oat protein pancakes', 'breakfast', 'veg', 32, 52, 13, 'Oats, eggs, banana, cottage cheese, berries', 'Blend the batter, cook small pancakes 2 minutes a side.'],
  ['salmonbagel', 'Smoked salmon & egg bagel', 'breakfast', 'fish', 30, 44, 19, 'Wholegrain bagel, smoked salmon, egg, light cream cheese, cucumber', 'Toast the bagel, spread, and stack.'],
  ['burrito', 'Turkey & egg breakfast burrito', 'breakfast', 'meat', 36, 42, 20, 'Wholewheat tortilla, lean turkey mince, eggs, salsa, peppers', 'Brown the turkey, scramble in the eggs, wrap with salsa.'],
  ['hash', 'Chicken sausage, egg & potato hash', 'breakfast', 'meat', 34, 40, 24, 'Chicken sausage, potatoes, eggs, onion, peppers', 'Crisp diced potatoes, add sliced sausage and veg, top with fried eggs.'],

  ['quinoabowl', 'Chickpea quinoa power bowl', 'lunch', 'vegan', 22, 78, 16, 'Quinoa, chickpeas, cucumber, tomato, avocado, lemon tahini dressing', 'Pile everything over warm quinoa and drizzle with dressing.'],
  ['lentilsoup', 'Lentil soup with wholegrain bread', 'lunch', 'vegan', 26, 74, 8, 'Red lentils, carrot, onion, tomatoes, cumin, wholegrain bread', 'Simmer 20 minutes until the lentils are soft. Makes great leftovers.'],
  ['beanbowl', 'Black bean burrito bowl', 'lunch', 'vegan', 21, 88, 14, 'Rice, black beans, corn, salsa, lettuce, avocado, lime', 'Warm the rice and beans, then top with the cold ingredients.'],
  ['halloumi', 'Halloumi & roasted veg wrap', 'lunch', 'veg', 26, 52, 27, 'Wholewheat wrap, halloumi, peppers, courgette, hummus, rocket', 'Grill the halloumi and veg, then roll up with hummus.'],
  ['friedrice', 'Egg fried rice with edamame', 'lunch', 'veg', 24, 70, 16, 'Cooked rice, eggs, edamame, peas, spring onion, soy sauce', 'Stir-fry cold rice on high heat, push aside and scramble in the eggs.'],
  ['tuna', 'Tuna salad wholegrain sandwich', 'lunch', 'fish', 36, 44, 16, 'Tuna, Greek yogurt, celery, wholegrain bread, lettuce, fruit on the side', 'Mix tuna with yogurt and celery, then build the sandwich.'],
  ['shrimpnoodle', 'Prawn rice noodle salad', 'lunch', 'fish', 30, 58, 10, 'Prawns, rice noodles, carrot, cucumber, herbs, lime, peanuts', 'Soak the noodles, toss with veg, prawns and a lime dressing.'],
  ['chickenbowl', 'Grilled chicken rice bowl', 'lunch', 'meat', 45, 65, 14, 'Chicken breast, rice, broccoli, carrots, teriyaki or soy sauce', 'Batch cook the chicken and rice for the week and reheat with veg.'],
  ['turkeywrap', 'Turkey avocado wrap', 'lunch', 'meat', 36, 44, 21, 'Wholewheat wrap, sliced turkey, avocado, tomato, spinach, mustard', 'Layer, roll tight and slice in half.'],
  ['beefstirfry', 'Beef & vegetable stir-fry with rice', 'lunch', 'meat', 38, 66, 19, 'Lean beef strips, mixed stir-fry veg, rice, garlic, ginger, soy sauce', 'Sear the beef fast, add veg for 3 minutes, serve over rice.'],

  ['tofustirfry', 'Tofu stir-fry with brown rice', 'dinner', 'vegan', 28, 70, 18, 'Firm tofu, broccoli, peppers, snap peas, brown rice, soy & ginger sauce', 'Crisp the tofu first, then stir-fry the veg and combine.'],
  ['chickpeacurry', 'Chickpea & spinach curry with rice', 'dinner', 'vegan', 20, 90, 16, 'Chickpeas, spinach, tomatoes, light coconut milk, curry paste, rice', 'Simmer the sauce for 15 minutes and stir in spinach at the end.'],
  ['lentilbolognese', 'Lentil bolognese pasta', 'dinner', 'vegan', 28, 98, 9, 'Wholewheat pasta, lentils, tomatoes, onion, carrot, garlic, herbs', 'Cook the sauce down until thick and toss with pasta.'],
  ['ricottabake', 'Spinach & ricotta pasta bake', 'dinner', 'veg', 28, 72, 19, 'Pasta, ricotta, spinach, tomato sauce, mozzarella', 'Mix, top with mozzarella and bake until golden.'],
  ['quesadilla', 'Bean & cheese quesadillas with salad', 'dinner', 'veg', 26, 60, 23, 'Wholewheat tortillas, refried or black beans, cheese, salsa, side salad', 'Fill, fold and toast in a dry pan until crisp.'],
  ['salmon', 'Baked salmon, potatoes & broccoli', 'dinner', 'fish', 40, 45, 28, 'Salmon fillet, baby potatoes, broccoli, lemon, olive oil', 'Roast the potatoes for 15 minutes, add salmon and broccoli for 12 more.'],
  ['fishtacos', 'Fish tacos with slaw', 'dinner', 'fish', 36, 54, 16, 'White fish, corn tortillas, cabbage slaw, lime, yogurt sauce', 'Pan-fry seasoned fish, flake into warm tortillas with slaw.'],
  ['chickensweet', 'Chicken, sweet potato & greens', 'dinner', 'meat', 46, 52, 16, 'Chicken breast, sweet potato, green beans, olive oil, paprika', 'Roast everything on one tray at 200°C / 400°F for 25 minutes.'],
  ['turkeychili', 'Turkey chili with beans', 'dinner', 'meat', 42, 50, 17, 'Lean turkey mince, kidney beans, tomatoes, onion, chili spices, rice', 'Brown the turkey, simmer everything for 25 minutes.'],
  ['steak', 'Steak, roasted potatoes & salad', 'dinner', 'meat', 44, 46, 28, 'Lean steak, potatoes, mixed salad, olive oil', 'Roast the potatoes, sear the steak, rest it 5 minutes before slicing.'],

  ['applepb', 'Apple with peanut butter', 'snack', 'vegan', 7, 28, 14, 'Apple, 1½ tbsp peanut butter', 'Slice and dip.'],
  ['hummus', 'Hummus with carrots & pita', 'snack', 'vegan', 8, 32, 9, 'Hummus, carrot sticks, small wholewheat pita', 'Portion the hummus so the tub lasts.'],
  ['trailmix', 'Trail mix', 'snack', 'vegan', 7, 22, 17, 'Almonds, cashews, raisins, dark chocolate chips', 'A small handful, about 45 g.'],
  ['plantshake', 'Plant protein shake & banana', 'snack', 'vegan', 24, 28, 3, 'Plant protein powder, water or soy milk, banana', 'Shake and go. Handy after training.'],
  ['cottage', 'Cottage cheese with pineapple', 'snack', 'veg', 22, 18, 4, 'Low-fat cottage cheese, pineapple chunks', 'Mix in a bowl.'],
  ['yogurtnuts', 'Greek yogurt with honey & walnuts', 'snack', 'veg', 18, 20, 9, 'Greek yogurt, honey, walnuts', 'Top the yogurt and eat.'],
  ['eggs', 'Two boiled eggs & fruit', 'snack', 'veg', 13, 16, 11, '2 eggs, a piece of fruit', 'Boil a batch of eggs for the week.'],
  ['tunacakes', 'Tuna on rice cakes', 'snack', 'fish', 22, 20, 4, 'Tuna, rice cakes, cucumber, black pepper', 'Spoon tuna over rice cakes.'],
  ['rollups', 'Turkey & cheese roll-ups', 'snack', 'meat', 22, 4, 10, 'Sliced turkey, cheese slices, mustard', 'Roll and eat.'],
].map(([id, name, type, cat, p, c, f, ingredients, how]) => ({ id, name, type, cat, p, c, f, kcal: 4 * p + 4 * c + 9 * f, ingredients, how }));

const MEAL_BY_ID = Object.fromEntries(MEALS.map(m => [m.id, m]));
const DIET_ALLOWS = {
  any: ['vegan', 'veg', 'fish', 'meat'],
  pescatarian: ['vegan', 'veg', 'fish'],
  vegetarian: ['vegan', 'veg'],
  vegan: ['vegan'],
};

const TIPS = [
  'Add a little weight or one more rep than last time. Small jumps add up fast.',
  'Sleep is when you actually build muscle. Aim for 7–9 hours.',
  'Stop each set 1–2 reps short of failure for most of your training.',
  'Protein at every meal makes hitting your daily target much easier.',
  'A 10 minute walk after meals helps digestion and adds to your step count.',
  'Warm up with 1–2 lighter sets of your first exercise before the working sets.',
  'Consistency beats intensity. A decent workout done today beats a perfect one skipped.',
  'Drink a glass of water with each meal and one during training.',
  'Weigh yourself at the same time of day and watch the weekly trend, not single days.',
  'Sore is fine, sharp pain is not. Swap the exercise if a joint complains.',
  'Prep two or three meals ahead so busy days do not derail your plan.',
  'Control the lowering part of each rep for 2–3 seconds.',
];

const REST_TIPS = [
  'Rest day. A 20–30 minute walk and some light stretching will help you recover.',
  'Recovery day. Get your steps in, eat your protein and sleep well.',
  'No lifting today. Easy movement like walking, cycling or mobility work is perfect.',
];

// Everyday staples, values per 100 g: [name, kcal, protein, carbs, fat, typical serving g, serving label]
const FOODS = [
  ['Chicken breast, cooked', 165, 31, 0, 3.6, 120, '1 breast'], ['Chicken thigh, cooked', 209, 26, 0, 11, 100, '1 thigh'],
  ['Turkey breast, cooked', 135, 30, 0, 1, 100, ''], ['Lean beef mince, cooked', 217, 26, 0, 12, 100, ''], ['Steak, sirloin, cooked', 206, 30, 0, 9, 150, '1 steak'],
  ['Salmon, cooked', 206, 22, 0, 13, 125, '1 fillet'], ['Tuna, canned in water', 116, 26, 0, 1, 100, '1 small can'], ['White fish, cooked', 105, 23, 0, 1, 130, '1 fillet'], ['Prawns, cooked', 99, 24, 0.2, 0.3, 100, ''],
  ['Egg, whole', 143, 12.6, 0.7, 9.5, 50, '1 egg'], ['Egg white', 52, 11, 0.7, 0.2, 33, '1 egg white'], ['Tofu, firm', 144, 17, 3, 9, 100, ''], ['Tempeh', 192, 20, 8, 11, 100, ''],
  ['Greek yogurt, plain 2%', 73, 10, 4, 2, 170, '1 pot'], ['Cottage cheese, low fat', 82, 12, 4, 2.3, 110, '½ cup'], ['Milk, semi-skimmed', 50, 3.4, 4.8, 1.7, 250, '1 glass'], ['Soy milk, unsweetened', 33, 3.3, 1.2, 1.8, 250, '1 glass'],
  ['Cheddar cheese', 403, 25, 1.3, 33, 30, '1 slice'], ['Mozzarella', 280, 28, 3, 17, 30, ''], ['Whey protein powder', 400, 80, 8, 6, 30, '1 scoop'],
  ['White rice, cooked', 130, 2.7, 28, 0.3, 160, '1 cup'], ['Brown rice, cooked', 123, 2.7, 26, 1, 160, '1 cup'], ['Pasta, cooked', 158, 5.8, 31, 0.9, 180, '1 plate'], ['Quinoa, cooked', 120, 4.4, 21, 1.9, 150, ''],
  ['Oats, dry', 379, 13, 68, 6.5, 40, '½ cup'], ['Wholegrain bread', 250, 12, 43, 3.5, 40, '1 slice'], ['White bread', 265, 9, 49, 3.2, 35, '1 slice'], ['Tortilla wrap, wholewheat', 290, 9, 48, 7, 60, '1 wrap'], ['Bagel', 270, 10, 53, 1.6, 95, '1 bagel'],
  ['Potato, boiled', 87, 1.9, 20, 0.1, 170, '1 medium'], ['Sweet potato, baked', 90, 2, 21, 0.2, 150, '1 medium'],
  ['Lentils, cooked', 116, 9, 20, 0.4, 150, ''], ['Chickpeas, cooked', 164, 9, 27, 2.6, 120, '½ can'], ['Black beans, cooked', 132, 9, 24, 0.5, 120, '½ can'], ['Edamame', 121, 12, 9, 5, 80, ''],
  ['Banana', 89, 1.1, 23, 0.3, 120, '1 medium'], ['Apple', 52, 0.3, 14, 0.2, 180, '1 medium'], ['Orange', 47, 0.9, 12, 0.1, 130, '1 medium'], ['Blueberries', 57, 0.7, 14, 0.3, 75, '½ cup'], ['Strawberries', 32, 0.7, 8, 0.3, 150, '1 cup'], ['Grapes', 69, 0.7, 18, 0.2, 80, ''],
  ['Avocado', 160, 2, 9, 15, 70, '½ avocado'], ['Broccoli, cooked', 35, 2.4, 7, 0.4, 90, '1 cup'], ['Spinach', 23, 2.9, 3.6, 0.4, 30, '1 handful'], ['Carrot', 41, 0.9, 10, 0.2, 60, '1 medium'], ['Tomato', 18, 0.9, 3.9, 0.2, 120, '1 medium'], ['Mixed salad leaves', 17, 1.3, 3, 0.2, 50, ''],
  ['Almonds', 579, 21, 22, 50, 28, '1 handful'], ['Peanut butter', 588, 25, 20, 50, 16, '1 tbsp'], ['Walnuts', 654, 15, 14, 65, 28, '1 handful'], ['Olive oil', 884, 0, 0, 100, 14, '1 tbsp'], ['Butter', 717, 0.9, 0.1, 81, 10, '1 pat'],
  ['Hummus', 166, 8, 14, 10, 30, '2 tbsp'], ['Honey', 304, 0.3, 82, 0, 21, '1 tbsp'], ['Dark chocolate 70%', 598, 8, 46, 43, 20, '2 squares'], ['Granola', 471, 10, 64, 20, 45, '½ cup'], ['Rice cakes', 387, 8, 82, 3, 9, '1 cake'],
  ['Orange juice', 45, 0.7, 10, 0.2, 250, '1 glass'], ['Cola', 42, 0, 10.6, 0, 330, '1 can'], ['Beer', 43, 0.5, 3.6, 0, 330, '1 bottle'], ['Latte, semi-skimmed milk', 46, 3, 4.5, 1.7, 350, '1 medium'],
  ['Pizza, margherita', 266, 11, 33, 10, 110, '1 slice'], ['Burger with bun', 254, 13, 24, 12, 220, '1 burger'], ['French fries', 312, 3.4, 41, 15, 115, '1 medium portion'],
].map(([name, kcal, p, c, f, serving, label]) => ({ name, kcal, p, c, f, serving, label, local: true }));
