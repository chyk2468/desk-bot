// The guided moves: what they are called, one short line on how, and which moves make a routine. The robot does each one: its poses have the same names in bot.js.
(function (root) {
  const MOVES = {
    'n-side': ['Ear to shoulder', 'Slowly to one side, then the other'], 'n-turn': ['Look over your shoulder', 'Left, then right'], 'n-nod': ['Chin to your chest', 'Then look up, gently'], 'n-shrug': ['Lift your shoulders', 'Up, hold, and let them drop'],
    'b-tall': ['Reach up tall', 'Both arms up, as high as you can'], 'b-lean': ['Lean to the side', 'One arm over your head'], 'b-twist': ['Turn your back', 'Left, then right. Hips stay still'], 'b-open': ['Open your chest', 'Arms back, look up a little'], 'b-post': ['Sit up straight', 'Shoulders back, like me'],
    'w-fist': ['Fist, then open wide', 'Spread your fingers'], 'w-bend': ['Bend your wrists', 'Up, then down'], 'w-circle': ['Circle your wrists', 'Slow, round circles'], 'w-shake': ['Shake your hands', 'Loose, like drying them'],
    'l-knee': ['Lift your knees', 'One, then the other'], 'l-squat': ['Small squats', 'Arms in front. Bend and stand up'], 'l-toes': ['Up on your toes', 'Up, then slowly down'], 'l-march': ['March on the spot', 'Swing your arms'],
    'e-far': ['Look far away', 'Out of a window is best'], 'e-side': ['Eyes left and right', 'Your head stays still'], 'e-up': ['Eyes up and down', 'Your head stays still'], 'e-blink': ['Slow blinks', 'Close, wait a moment, open'],
    'r-jack': ['Jumping jacks', 'Or step out, one side at a time'], 'r-push': ['Push-ups on the wall', 'Hands flat, body straight'], 'r-knees': ['High knees', 'As fast as feels good'], 'r-back': ['Step back and bend', 'One leg, then the other'], 'r-situp': ['Sit-ups', 'On the floor, slowly'], 'r-seat': ['Sit and turn', 'Touch the floor on each side'], 'r-punch': ['Punch the air', 'Left, right, left, right'],
  };
  const ROOM = ['l-march', 'r-jack', 'l-squat', 'r-push', 'r-knees', 'r-back', 'r-situp', 'r-seat', 'r-punch'];
  // name, seconds for each move, seconds to get ready, the moves
  const ROUTINES = {
    quick: ['2 minutes', 20, 4, ['n-side', 'b-tall', 'w-bend', 'l-knee', 'e-far']], desk: ['3 minutes', 20, 6, ['n-turn', 'n-shrug', 'b-lean', 'b-twist', 'w-fist', 'l-squat', 'e-far']],
    neck: ['Neck', 20, 4, ['n-side', 'n-turn', 'n-nod', 'n-shrug']], back: ['Back', 20, 4, ['b-post', 'b-tall', 'b-lean', 'b-twist', 'b-open']], wrists: ['Wrists', 20, 4, ['w-fist', 'w-bend', 'w-circle', 'w-shake']], legs: ['Legs', 20, 4, ['l-knee', 'l-toes', 'l-squat', 'l-march']], eyes: ['Eyes', 15, 4, ['e-far', 'e-side', 'e-up', 'e-blink']],
    room7: ['7 min workout', 30, 12, [...ROOM, 'b-tall']], room12: ['12 min workout', 30, 12, [...ROOM, ...ROOM.slice(1, 8), 'b-tall']],
  };
  Object.assign(root, { MOVES, ROUTINES });
})(typeof window === 'undefined' ? module.exports : window);
