// Writes the Gemini prompt for each playable goblin, and for Grizzleghast's
// sheep, into art/prompts/. node art/goblin-prompts.mjs
import { writeFileSync } from 'node:fs';

const MAGENTA = ['magenta (#FF00FF)', 'magenta, pink, purple or near-magenta'];
const BLUE = ['pure blue (#0000FF)', 'blue or near-blue (pinks and purples are fine)'];
const STYLE = `Style: cel-shaded outline style, thick clean black outlines around the silhouette and major interior linework, sharp details, cel-shaded FLAT colors with a limited palette (2-3 hard-edged tonal steps per surface, no soft gradients, no glow, no transparency). Weathered fantasy palette with a few clear accent colors. Single consistent light direction from the upper left in every panel. This asset must stay legible when shrunk to about 80 pixels tall: strong contrast between neighboring color regions, a bold and distinctive silhouette, a small number of simple shapes.`;
const GRID = (one) => `This is a SINGLE image containing a 2x2 grid of 4 equal square panels (2 wide, 2 tall). CRITICAL: ${one}`;
const frame = ([color, avoid]) => `Framing: each panel uses an elevated 3/4 top-down strategy-game view. The character is the same size in every panel, centered, with about 12% padding on all sides, full body visible from the top of the head (and any hat) to the feet, feet at the same height in every panel. Nothing may touch or cross the panel edge. Do NOT paint a ground shadow or any ground under the character.

Background: a single flat, solid, saturated ${color} background in every panel, completely uniform, running edge to edge with no frames, boxes, black lines, white margins or gaps between the panels, no gradient, no shadow or glow cast onto it -- this will be chroma-keyed out, so nothing in the subject itself should be ${avoid}.

Do not include any text, letters, watermark, logo, panel numbers, UI elements, or border decoration in the image.`;

const GOBLINS = {
  mumbleypeg: ['an adult female goblin pirate captain, a swashbuckling heroine, courageous to the point of foolishness', 'She has long, thick, wavy dark auburn hair tumbling past her shoulders with a few beads braided in, and big gold hoop earrings in her large pointed ears. She wears a scavenged pirate outfit that is clearly too big for her: an oversized dark red long coat with gold trim and rolled-up sleeves, open over a cream ruffled blouse and a wide brown corset belt with a brass buckle that shows her waist, brown knee breeches, and a big floppy black tricorn hat with a feather. A black eye patch is pushed UP onto her forehead so that both eyes are visible.', 'a swaggering, confident grin'],
  stabscotch: ['a male goblin bishop, pious but unhinged', 'In ALL FOUR panels he wears the same tall pointed black bishop\'s mitre hat trimmed in gold: the hat is never missing, not even while throwing or cheering, so leave room above his head for it. He wears long black clerical robes, and a dozen mismatched little gold and silver holy charms, amulets and trinkets of invented shapes hang on chains across his chest. One of his large ears is ragged and torn. The sleeves are wide but his hands are clearly visible.', 'a wide-eyed, fervent stare'],
  laurel: ['an adult female goblin sorceress who styles herself as a fairy princess, crossed with 1980s goth fashion', 'She has long, voluminous, teased black hair with a bold purple streak, falling past her shoulders, a small crooked silver tiara, purple eyeshadow and dark plum lipstick. She wears a layered pink tutu dress with a fitted bodice, a small cropped black jacket covered in pretty pins and ribbons, a black ribbon choker, black-and-purple striped leggings that end at the ankle. She has NO wings in this picture (the game adds them itself): nothing pink or lilac behind her. She is barefoot. A short wand with a yellow star and ribbons is tucked into her belt.', 'a delighted, slightly dangerous smile'],
  pilcrow: ['a male goblin RANGER, a hooded woodland hunter and tracker straight out of a fantasy role-playing game, sinister and dashing', 'CRITICAL, in ALL FOUR panels: he wears a long, weathered dark forest-green hooded cloak with the deep pointed HOOD pulled UP and far forward over his head. The opening of the hood is filled with flat, solid, near-BLACK shadow. NO face is visible: no nose, no cheeks, no skin, no beard. The ONLY things showing in that black shadow are two narrow, slanted, glinting AMBER-YELLOW eyes and, below them, one wide, wicked, crescent-shaped grin of big sharp jagged white teeth. His two very large pointed bright leaf-green goblin ears stick out sideways through slits in the hood. Under the cloak, which hangs open at the front and ends at his calves with a tattered hem, he wears well-worn brown leather ranger\'s armor: a studded chestnut leather jerkin, a diagonal tan baldric strap with a brass buckle across his chest, layered leather shoulder guards, laced leather bracers, a wide belt with pouches, brown leather breeches and tall soft leather boots. A quiver of arrows with pale feathers shows behind one shoulder. His bare hands are bright leaf-green, clearly green and never brown.', 'hidden by the hood, apart from glinting eyes and a wicked grin of sharp teeth in the darkness'],
  plumbbob: ['a male goblin alchemist, a mad scientist obsessed with fire and explosions', 'He wears an off-white alchemist\'s straitjacket that has come undone, covered in many small pockets holding colored glass vials, with loose buckled leather straps dangling from it and singed edges. Big round brass goggles with orange lenses sit over his eyes, and his wild frizzy grey hair stands straight up, smoking-black at the tips.', 'a manic, toothy, open-mouthed laugh'],
  spooncroft: ['a male goblin bard, a melancholy romantic poet in the style of a 1980s goth rock singer', 'He has long, thick black hair hanging down over one eye, a very long dark charcoal coat that almost reaches the ground, a burgundy waistcoat, and big white lace cuffs and a lace cravat. A small lute is slung across his back, its neck visible over one shoulder.', 'a wistful, brooding, sorrowful look'],
  rahrah: ['an adult female goblin who has drunk forty cups of coffee and is vibrating with energy', 'She has an enormous mane of long, curly bright orange-red hair, frazzled and standing out on end in every direction as if she had an electric shock, with stray corkscrew curls springing loose and a small green bow knocked crooked, and freckles across her nose. She wears a cream off-the-elbow peasant blouse, a fitted brown leather bodice vest, a knee-length green skirt with a ragged hem, and a wide leather belt loaded with mugs, a tankard and corked bottles in different colors.', 'EXTREMELY over-caffeinated in every panel, and it must be obvious at a tiny size: two HUGE perfectly round bulging eyes, wide open with white showing all the way around and TINY pinprick pupils, one eye slightly bigger than the other, eyebrows shot up high, and an enormous manic open-mouthed grin showing lots of teeth. Her eyes are NEVER closed, squinting or half-lidded, not even when cheering. Tense raised shoulders, stiff splayed fingers, a jittery, twitchy, about-to-explode posture. Funny and lovable, not scary'],
  grizzleghast: ['a male goblin wizard, a wild creature trying to look studious', 'He wears deep teal wizard\'s robes with a few simple yellow stars that are far too big for him: the hem pools around his feet and the wide sleeves are bunched up at his elbows. A tall, bent, floppy teal wizard\'s hat slips down over his brow, and he has a scruffy little grey beard. A crooked wooden wand is tucked in his rope belt.', 'a squinting, over-confident look'],
};
// Drawn from the reference picture of Gobb, the women all came out looking like him, so theirs is
// generated without it.
const WOMEN = ['mumbleypeg', 'laurel', 'rahrah'];
const FACE = `CRITICAL: she must read instantly as a WOMAN, even at a very small size. Feminine face: a smooth, soft, heart-shaped face with high cheeks and a small chin, a SMALL short button nose (never long, hooked or drooping), large expressive eyes with thick dark upper eyelashes, slim arched eyebrows, full tinted lips. No wrinkles, no warts, no heavy brow, no beard, no sunken cheeks. Feminine build: slim neck, narrow shoulders, defined waist, rounded hips, slender arms. Fully and practically dressed, a charming cartoon adventurer.`;
for (const [id, [who, wears, mood]] of Object.entries(GOBLINS)) {
  const woman = WOMEN.includes(id);
  writeFileSync(`art/prompts/goblin_${id}_sheet_2x2.txt`, `Game asset: playable goblin character, animation sheet (category: unit). ${woman ? 'A goblin woman with green skin and very large pointed ears, in a weathered storybook-fantasy cartoon style.' : `The attached picture shows the goblin species and art style to match: olive-green skin, very large pointed ears, long nose, big round pale eyes, wiry limbs, big hands and feet. Match its linework and proportions, but draw the NEW character described below, not that one, and give it NO knife.`}

${GRID('there is exactly ONE character in this image, appearing exactly once per panel -- never two, never a duplicate or twin in the same panel. All 4 panels show the SAME character -- identical identity, outfit, colors, proportions, size and camera angle -- only the POSE changes from panel to panel.')}

${STYLE}

Subject (locked across all 4 panels): ${who}. A small goblin with ${woman ? 'clear mid-green' : 'clearly GREEN olive'} skin, stubby proportions and an oversized head (roughly 1:2.5 head-to-body ratio). ${woman ? `${FACE} ` : ''}${wears} Expression: ${mood}. Both hands are EMPTY in every panel, with nothing held.

Panel-by-panel pose (each panel needs a real, unmistakable difference in where the arms and legs are):
${id === 'laurel' ? '- Panel 1 (top-left): HOVERING in the air like a fairy, facing the camera and turned slightly toward the RIGHT side of the image, legs hanging loosely together with toes pointing down, one knee a little bent, both arms held low and out to the sides with open empty hands.' : `- Panel 1 (top-left): STANDING, facing the camera and turned slightly toward the RIGHT side of the image, feet apart, both arms held low and out to the sides with open empty hands.`}
- Panel 2 (top-right): THROWING. The arm on the LEFT side of the image is raised HIGH above the head with an open, empty, cupped hand, wound up to throw; the other arm points toward the right side of the image. Body leaning back.
- Panel 3 (bottom-left): RUNNING toward the right side of the image, body leaning forward, legs wide apart mid-stride, the hand on the right side of the image reaching forward, empty.
- Panel 4 (bottom-right): CHEERING. BOTH arms thrown up high and wide, head tilted back, mouth wide open in a triumphant cackle, one foot off the ground.

${frame(id === 'laurel' ? BLUE : MAGENTA)}
`);
}
writeFileSync('art/prompts/sheep_sheet_2x2.txt', `Game asset: two polymorphed animals, animation sheet (category: unit).

${GRID('there is exactly ONE animal in each panel. The two TOP panels show the same sheep, and the two BOTTOM panels show the same chicken.')}

${STYLE}

Subjects: a round, very fluffy cream-white sheep with a dark grey face and legs, small floppy ears and a bewildered, worried expression; and a plump russet-brown hen with a red comb, an alarmed expression, and a tiny crooked teal wizard's hat with a yellow star on its head. Both are comical, and about equally large in their panels.

Panel by panel, every animal facing the RIGHT side of the image:
- Panel 1 (top-left): the sheep STANDING still.
- Panel 2 (top-right): the same sheep HOPPING, all four legs off the ground and tucked, ears flying up.
- Panel 3 (bottom-left): the hen STANDING, looking alarmed.
- Panel 4 (bottom-right): the same hen RUNNING in a panic, wings spread, one leg forward and one back.

${frame(MAGENTA)}
`);

// One picture each of the goblin after going kaput. Drawn from its own standing picture.
const DOWN = {
  gobb: 'He is COMPLETELY BALD, with a smooth round olive-green head and no hair at all, and his skin is clearly olive GREEN. Sitting on his bottom on the ground with both legs splayed out in front, bawling like a toddler with his mouth wide open and square, both fists rubbing the corners of his eyes. NO knives and nothing in his hands.',
  mumbleypeg: 'Sitting on her bottom on the ground, legs splayed out in front of her, her big coat pooled around her, hugging her black tricorn hat tightly to her chest with both arms so that her messy auburn hair shows, chin wobbling, lower lip stuck out, crying her heart out.',
  stabscotch: 'Kneeling on the ground, robes pooled around him, his tall black mitre hat crumpled and bent over to one side but still on his head. He is furious with all his gods: ONE arm is thrust straight up high above him, shaking a clenched FIST at the sky, and the other arm hangs down with its hand flat on the ground, far away from the first. His hands are far apart and NEVER touch: no praying, no clasped hands. Face tipped up, mouth wide open in an outraged, heartbroken howl, tears streaming.',
  laurel: 'Sitting on the ground in the middle of her puffed-out pink tutu, striped legs folded to one side, tiara slipping off, holding the two halves of her snapped star wand, sobbing with thick black mascara running down both cheeks. She has NO wings in this picture: nothing pink or lilac behind her.',
  pilcrow: 'Sitting slumped on his bottom on the ground, knees drawn up, cloak pooled around him, clutching the edges of his hood and pulling it down with both hands, sulking and heartbroken. The hood is still UP and the inside of it is still flat, near-BLACK shadow with NO face, nose or skin visible: only two big, round, sad, brimming AMBER-YELLOW eyes, and below them a wobbly, upside-down, downturned mouth of sharp white teeth. Two fat streams of tears pour out of the darkness of the hood. His big green ears droop.',
  plumbbob: 'Sitting on his bottom on the ground, legs splayed, covered in black soot smudges, coat in tatters, grey hair frazzled and burnt at the tips, goggles pushed up on his forehead with one orange lens cracked, his bare eyes huge and brimming, mouth in a wobbly mix of a mad grin and a sob.',
  spooncroft: 'A theatrical swoon: half lying on the ground, propped on one elbow, long coat spread around him, the back of his other hand pressed dramatically to his forehead, face turned up, eyes closed, rivers of tears running down his cheeks. A little lute with snapped strings lies against his side, touching him.',
  rahrah: 'Sitting on the ground with her legs splayed. One arm is raised in front of her at head height, and that hand holds a wooden mug by its handle turned COMPLETELY UPSIDE DOWN: the open rim points straight DOWN at the ground and the flat round wooden BASE of the mug points straight UP at the sky, as if shaking out the last drop. One single small brown drop hangs from the rim, and nothing else comes out, because the mug is EMPTY. Her other hand is held out flat below it to catch the drop. She stares at the mug, her huge round bulging eyes with tiny pupils brimming over with tears, mouth a big wobbly wail, her frazzled orange curls drooping.',
  grizzleghast: 'Sitting on the ground in a heap of his oversized teal robes, his tall starry wizard hat crumpled and slipping down over one eye, holding the two halves of his snapped wooden wand, one in each hand, looking down at them and blubbering with his mouth wide open, tears running into his scruffy grey beard.',
};
for (const [id, pose] of Object.entries(DOWN)) {
  const [color, avoid] = id === 'laurel' ? BLUE : MAGENTA;
  writeFileSync(`art/prompts/goblin_${id}_down.txt`, `Game asset: a playable goblin character who has just lost, ONE single picture (category: unit).

The attached picture shows the character. Keep the identity exactly: the same face, GREEN skin, ears, hair, clothes, colors, proportions with an oversized head, and the same drawing style. Change ONLY the pose and the expression.

New pose: ${pose}

Comical and sympathetic, like a sad cartoon, never gory. The tears are big, bold, pale blue-white cartoon streams and drops with dark outlines, attached to the face: no loose drops floating in the air, and no puddle.

${STYLE.replace(' in every panel', '')}

Framing: an elevated 3/4 top-down strategy-game view, the character facing the camera and turned slightly toward the RIGHT side of the image. Exactly ONE character, one pose, full body visible, large and centered, with about 10% padding on all sides. Nothing may touch the edge of the picture. Do NOT paint a ground shadow or any ground.

Background: a single flat, solid, saturated ${color}, completely uniform, with no frames, borders, lines, gradient, shadow or glow. It will be chroma-keyed out, so nothing in the subject itself should be ${avoid}.

No text, letters, watermark or logo.
`);
}

// A second sheet for each goblin: asleep, laughing, blown up and drinking. Drawn from its own
// standing picture. Each: [asleep, laughing, blown up, drinking].
const POSES = {
  gobb: ['curled up on his side on the ground like a baby, knees tucked up, eyes shut, sucking his thumb', 'clutching his round belly with both hands, knees knocking, eyes squeezed shut, mouth wide open in a dim-witted guffaw', 'seen from the front, upright but tilted over backwards, eyes crossed, tongue flapping out. He has EXACTLY two arms and two legs: count them', 'his whole bald head, both pale eyes and both ears clearly visible, holding a wooden mug by its handle in ONE hand and guzzling from it at his mouth, cheeks bulging, eyes crossed looking at the mug, white froth all round his mouth, the other hand rubbing his belly'],
  mumbleypeg: ['sprawled on her back against a small brown sack of gold coins that she uses as a pillow, one arm hugging the sack, legs crossed at the ankle, hat tipped down over her brow, eyes shut, mouth open in a snore', 'hands on hips, chest out, head thrown back, eyes squeezed shut, roaring a swaggering pirate laugh', 'her hat flying off just above her head but still touching her hair, coat tails flapping', 'one boot up on a small wooden keg, one fist on her hip, head tipped back, swigging from a brown bottle held to her lips'],
  stabscotch: ['flopped on his back on the ground, snoring with his mouth wide open, arms flung out limply to either side with the palms up, hands far apart and NOT praying, one bare foot sticking up, his tall mitre hat slipped down over one eye', 'arms spread wide to the heavens, head thrown back, eyes wide and crazed, bellowing a fanatical laugh', 'robes blown up round his knees to show skinny green legs, holding his tall mitre hat on with one hand', 'holding a big golden goblet high in both hands like a sacred chalice, tipping it to his open mouth, eyes rolled up in rapture'],
  laurel: ['curled up asleep on her side on the ground, knees tucked up, cheek resting on her folded hands, eyes shut, smiling sweetly', 'doubled over with one hand over her belly and the other slapping her raised knee, eyes squeezed shut, mouth wide open showing little fangs in a wicked cackle', 'tutu blown inside out like an upturned umbrella over her striped leggings, hair streaming, tiara slipping', 'gulping greedily from a big wooden mug held in one hand, the little finger of that hand stuck out daintily, her other hand on her hip'],
  pilcrow: ['sitting on the ground leaning back with his legs stretched out and boots crossed, arms folded over his chest, hood pulled down low, napping like a hunter with ONE EYE OPEN. Inside the black shadow of the hood: on the left, one BIG wide-open round glowing amber eye with a black pupil; on the right, one shut eye, just a thin curved amber line; below them, a small jagged-toothed snoozing mouth', 'hunched forward, shoulders up, rubbing his hands together in a sinister snicker; inside the black hood the eyes are two narrow amber arcs and the toothy grin is huge', 'cloak flapping wildly, hood STILL UP and still full of black shadow, the two amber eyes huge and round, the toothy mouth a round shout, arrows spilling from his quiver but still touching it', 'sneaking a sip: the brim of a wooden mug, held in both hands, disappears into the black shadow of his hood, amber eyes looking sideways over it'],
  plumbbob: ['collapsed flat on his belly on the ground, face turned to the side on his folded arm, bottom a little in the air, goggles pushed up on his forehead, eyes shut, mouth open and drooling, the tips of his grey hair burnt black', 'leaning back with both clawed hands raised in front of him, fingers hooked, shrieking with unhinged laughter, mouth enormous', 'loose straps and glass vials flying but still attached, goggles knocked crooked, still GRINNING with delight', 'head tipped back, pouring a round glass beaker of bubbling bright green liquid into his wide-open mouth with one hand, the other hand\'s fingers splayed in excitement'],
  spooncroft: ['lying curled on his side on the ground, hugging his small lute tightly like a teddy bear, long coat spread over him like a blanket, hair over his face, eyes shut', 'the back of one hand to his forehead and the other arm flung out to the side, head thrown back, eyes shut, in a big theatrical, melodramatic laugh', 'long coat and black hair streaming, one arm flung out like a tragic actor, mouth open in an operatic wail', 'a dramatic toast: one arm flung wide, the other hand tipping a big silver goblet of dark red wine to his lips, eyes shut in sorrow'],
  rahrah: ['finally crashed: flat on her back on the ground, arms and legs spread out like a starfish, eyes SHUT for once, mouth wide open snoring, two empty wooden mugs lying against her side, touching her', 'bent forward slapping both knees, huge bulging eyes wide open, mouth enormous, cackling madly', 'arms and legs out like a star, mane of orange curls exploding in every direction, huge bulging eyes, mouth open in a thrilled scream', 'pouring TWO wooden mugs into her wide-open mouth at once, one in each hand, huge bulging eyes wide open, brown drops splashing round her lips'],
  grizzleghast: ['sitting upright on the ground, arms folded inside his wide sleeves, chin sunk into his beard, his tall floppy wizard hat slipped right down over his eyes, mouth open in a snore', 'hunched and wheezing with laughter, one hand holding his side and the other pointing forward mockingly, eyes screwed shut, few crooked teeth showing', 'enormous robes ballooning round him, hat blown straight up but still touching his head, beard blown sideways, eyes huge', 'holding a wooden mug under his long nose with both hands and sniffing it suspiciously, one eyebrow raised, one eye squinting into it'],
};
for (const [id, [asleep, laughing, flung, drinking]] of Object.entries(POSES)) {
  const woman = WOMEN.includes(id);
  const alone = id === 'laurel';         // she sleeps in her wings, in a picture of its own
  const clothes = GOBLINS[id]?.[1] || 'He is COMPLETELY BALD, with a smooth round olive-green head, a long nose, big pale eyes, crossed brown leather straps over his bare chest and a ragged brown loincloth. NO knives in any panel.';
  writeFileSync(`art/prompts/goblin_${id}_poses_2x2.txt`, `Game asset: playable goblin character, animation sheet (category: unit).

The FIRST attached picture shows the character. Keep the identity exactly in every panel: the same face, ears, hair, clothes, colors, proportions with an oversized head, and the same drawing style and linework. ALL skin (face, ears, hands, legs, feet) is clearly leaf GREEN in every panel, never brown, tan, pink or purple. Change ONLY the pose and the expression.

${GRID('there is exactly ONE character in this image, appearing exactly once per panel -- never two, never a duplicate or twin in the same panel. All 4 panels show the SAME character at the SAME drawing scale: the HEAD is the same size in all four panels, even where the body is lying down.')}

${STYLE}

The character: ${clothes.replace(/In ALL FOUR panels he/, 'In all four panels he').replace(/ not even while throwing or cheering,/, '')}${woman ? ' She must read instantly as a WOMAN: soft heart-shaped face, small button nose, long lashes, full lips, defined waist. No wrinkles or warts.' : ''}

Panel by panel (each must be instantly readable at a tiny size, as comical as a classic cartoon):
- Panel 1 (top-left): FAST ASLEEP, ${asleep}. Cozy and relaxed, seen from the same elevated 3/4 view, low and WIDE in the panel. No "Z" letters.
- Panel 2 (top-right): LAUGHING hysterically, ${laughing}. On their feet. Hands empty.
- Panel 3 (bottom-left): BLOWN UP, flying helplessly through the air after an explosion: body tumbling backwards, arms and legs flailing in all directions, both feet far off the ground, a few black soot smudges on skin and clothes, ${flung}. Not hurt, no blood, comical. NO explosion, smoke, fire or debris drawn.
- Panel 4 (bottom-right): DRINKING, standing, ${drinking}. Anything held is attached to the hands.
${alone ? '\nShe has NO wings at all in this picture: nothing pink or lilac behind her.\n' : ''}
Framing: each panel uses an elevated 3/4 top-down strategy-game view, the character turned slightly toward the RIGHT side of the image, centered, with about 12% padding on all sides and the whole body visible. Nothing may touch or cross the panel edge. Nothing floats loose: every object touches the character. Do NOT paint a ground shadow, motion lines or any ground.

${frame(id === 'laurel' ? BLUE : MAGENTA).split('\n\n').slice(1).join('\n\n')}
`);
}
writeFileSync('art/prompts/goblin_laurel_asleep.txt', `Game asset: a playable goblin character fast asleep, ONE single picture (category: unit).

The FIRST attached picture shows the character. Keep the identity exactly: the same face, GREEN skin, ears, hair, tiara, clothes, colors, proportions with an oversized head, and the same drawing style. The SECOND attached picture is one of her two fairy wings.

New pose: FAST ASLEEP, lying on her side on the ground, curled up in a ball with her knees tucked up, her cheek on her folded hands, eyes shut with long lashes, smiling sweetly. Her two pink and lilac fairy wings are folded down over her body like a cozy blanket, tucked right round her: they do NOT stick up or out. Her head, one arm and her bare toes peek out. The whole shape is low and WIDE, about twice as wide as it is tall.

${STYLE.replace(' in every panel', '')}

Framing: an elevated 3/4 top-down strategy-game view. Exactly ONE character, full body visible, large and centered, with about 10% padding on all sides. Nothing may touch the edge of the picture. Do NOT paint a ground shadow or any ground. No "Z" letters.

Background: a single flat, solid, saturated ${BLUE[0]}, completely uniform, with no frames, borders, lines, gradient, shadow or glow. It will be chroma-keyed out, so nothing in the subject itself should be ${BLUE[1]}.

No text, letters, watermark or logo.
`);

// Drawn again on their own: on the sheet they came out with three legs, or no hat.
const FLUNG = {
  gobb: 'a small BALD goblin with crossed brown straps and a ragged brown loincloth, no knives. Eyes crossed, tongue flapping out',
  mumbleypeg: 'her big dark tricorn hat with its feather is still ON her head, black eye patch over the eye on the right of the image, red coat tails flapping, mouth open in a yell',
};
for (const [id, how] of Object.entries(FLUNG)) {
  writeFileSync(`art/prompts/goblin_${id}_flung.txt`, `Game asset: a playable goblin character blown up by a bomb, ONE single picture (category: unit).

The attached picture shows the character. Keep the identity exactly: the same face, leaf GREEN skin, ears, hair, clothes, colors, proportions with an oversized head, and the same drawing style. Change ONLY the pose and the expression.

New pose: flying helplessly through the air, seen from the FRONT, body tilted back about 40 degrees, head toward the upper left, feet toward the lower right. ${how}.
ANATOMY, count the limbs: EXACTLY TWO arms, flung out to either side with open hands, and EXACTLY TWO legs, kicking apart, with one foot each. Four limbs in total and no more. A few black soot smudges. Not hurt, no blood, comical.

${STYLE.replace(' in every panel', '')}

Framing: an elevated 3/4 top-down strategy-game view. Exactly ONE character, full body visible, centered, with about 12% padding on all sides. Nothing may touch the edge of the picture. NO explosion, smoke, debris, motion lines, ground or shadow.

Background: a single flat, solid, saturated ${MAGENTA[0]}, completely uniform, with no frames, borders, lines, gradient, shadow or glow. It will be chroma-keyed out, so nothing in the subject itself should be ${MAGENTA[1]}.

No text, letters, watermark or logo.
`);
}
