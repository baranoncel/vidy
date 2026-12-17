/**
 * What a user brings to a text-only template: their product, creator,
 * character or place. Drafted by scripts/draft-template-brings.ts and
 * scripts/draft-template-fallbacks.ts, then reviewed. Each slot's fallback is
 * the original prompt's words for that subject, so the template still runs as
 * shown when no picture is added.
 */
export interface BringSlot {
  /** The @name in the prompt. */
  name: string;
  label: string;
  kind: "character" | "product" | "photo";
  fallback: string;
}

export interface TemplateBrings {
  /** reference: the pictures guide a new scene; start: the one photo is the opening frame. */
  as: "reference" | "start";
  prompt: string;
  slots: BringSlot[];
}

export const TEMPLATE_BRINGS: Record<string, TemplateBrings> = {
  "product-ad-vertical": {
    "as": "reference",
    "prompt": "@product stands on a wet black stone pedestal in a dark studio. Slow macro push-in from a low angle, water droplets beading on the surface, a single warm rim light sweeping left to right to reveal the case. Shallow depth of field, soft haze, glossy reflections. The camera settles on a centered hero frame with empty space at the top for text",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "A sleek matte black wireless earbud case"
      }
    ]
  },
  "ugc-selfie-review": {
    "as": "reference",
    "prompt": "Photorealistic handheld selfie video of @creator in a bright bedroom holding up @product next to her face. She speaks to the camera casually: \"Okay, I've been using this for two weeks and I'm obsessed.\" Natural window light, slight phone camera shake, real skin texture. She turns the jar toward the lens and smiles",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a young woman wearing a casual hoodie"
      },
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a small pink face cream jar"
      }
    ]
  },
  "food-macro-b-roll": {
    "as": "reference",
    "prompt": "Extreme macro slow-motion shot of honey being drizzled onto @dish, steam rising, butter melting at the top. Warm side light, dark wooden table, creamy bokeh background. The camera slowly orbits a quarter turn around the stack",
    "slots": [
      {
        "name": "dish",
        "label": "Your dish",
        "kind": "product",
        "fallback": "a stack of fluffy pancakes topped with fresh blueberries"
      }
    ]
  },
  "real-estate-walkthrough": {
    "as": "start",
    "prompt": "One continuous gimbal shot gliding slowly through @property, starting from the exact view in the supplied photo at the entrance hallway, moving past an open kitchen with white marble counters, into a living room with floor-to-ceiling windows, and ending at the balcony with a view of the city skyline at sunset. Natural daylight, clean architectural lines, wide lens, steady eye-level movement, no people",
    "slots": [
      {
        "name": "property",
        "label": "Your property",
        "kind": "photo",
        "fallback": "a bright modern apartment"
      }
    ]
  },
  "studio-packshot": {
    "as": "reference",
    "prompt": "Professional e-commerce product photo of @product, centered on a seamless light gray background, soft diffused key light from top left, subtle contact shadow, crisp focus on the stitching, true-to-life color, 100mm lens, high detail, no props, no text",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a white leather sneaker with a gum sole"
      }
    ]
  },
  "lifestyle-product-scene": {
    "as": "reference",
    "prompt": "@product on a sunlit travertine bathroom shelf next to a eucalyptus sprig and a folded linen towel, morning light through a window casting soft leaf shadows, warm neutral palette, shallow depth of field, editorial magazine photography",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "An amber glass skincare bottle with a dropper"
      }
    ]
  },
  "youtube-thumbnail": {
    "as": "reference",
    "prompt": "YouTube thumbnail: @creator with a surprised expression on the right third of the frame pointing at a tall stack of plain gold coins with no symbols or logos on the left, saturated colors, strong rim light, blurred background, bold white headline text with a thick black outline reading \"SAVED 10K\" at the top left, high contrast, sharp",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a man in his 30s"
      }
    ]
  },
  "professional-headshot": {
    "as": "reference",
    "prompt": "Professional corporate headshot of @person, shoulders slightly angled, warm confident smile, soft studio key light with gentle fill, neutral blurred gray-blue backdrop, 85mm lens, natural skin texture, sharp eyes",
    "slots": [
      {
        "name": "person",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a woman in her late 30s with short dark curly hair wearing a navy blazer"
      }
    ]
  },
  "ugc-earbuds-unboxing-ad": {
    "as": "reference",
    "prompt": "Vertical selfie-style UGC video: a cheerful @creator sits at a bright desk, lifts the lid of a small plain white box and pulls out @product, shows it to the camera and says, \"Okay, I've been so excited to open this. Let's take a closer look.\" Handheld phone camera, soft window light, natural casual vibe",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a matte sage green earbud case"
      },
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "woman in her 20s with box braids"
      }
    ]
  },
  "ugc-problem-solution-ad": {
    "as": "reference",
    "prompt": "Vertical UGC ad: a friendly @creator points their phone at a gray sofa covered in white dog hair and says, \"This is my couch every single day.\" The same @creator rolls @product across the sofa once, revealing a clean stripe, and grins at the camera, \"Now look at the difference.\" Handheld phone camera, bright living room daylight, authentic",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a plain orange reusable pet hair roller"
      },
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "man in his 30s"
      }
    ]
  },
  "ugc-serum-testimonial-ad": {
    "as": "reference",
    "prompt": "Vertical testimonial UGC video: a warm @creator sits in a sunny bathroom, holds up @product, and says warmly to the camera, \"Three weeks in, and this is officially part of my daily routine.\" The same @creator smiles and touches their cheek. Handheld phone camera, soft morning light, honest and relaxed",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a small frosted glass dropper bottle with no label"
      },
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "South Asian woman in her 40s with natural makeup"
      }
    ]
  },
  "ugc-day-in-my-life-ad": {
    "as": "reference",
    "prompt": "Vertical day-in-my-life vlog: @creator walks down a sunny city sidewalk holding their phone out in selfie mode, brings @product into frame and says, \"Day in my life, and this goes everywhere with me.\" Walking handheld camera, morning sun, upbeat and natural",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a matte black steel water bottle with no logo"
      },
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a young Black man in a green bomber jacket"
      }
    ]
  },
  "ugc-cardigan-try-on-ad": {
    "as": "reference",
    "prompt": "Vertical mirror try-on video: @creator films a try-on in a full-length mirror in a bright bedroom, slips on @outfit, adjusts the fit, does a small twirl and says, \"Okay, here's how it looks on. What do you think?\" Phone visible in the mirror, warm daylight, cozy relaxed vibe",
    "slots": [
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "an oversized chunky cream knit cardigan"
      },
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a stylish East Asian woman in her 20s"
      }
    ]
  },
  "ugc-before-after-cleaner-ad": {
    "as": "reference",
    "prompt": "Vertical UGC close-up: on a kitchen counter sit two muddy white sneakers with no logos; a man's hands apply @product to one shoe and wipe it with a cloth, revealing bright clean white next to the dirty one, and his voice says, \"Left is before, right is after.\" Handheld phone, bright daylight, satisfying",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "foam from a plain clear spray bottle"
      }
    ]
  },
  "ugc-night-hair-routine-ad": {
    "as": "reference",
    "prompt": "Vertical evening routine UGC: a relaxed @creator sits on the bed, dispenses a small amount of @product into their palm, works it through their hair and says softly to the camera, \"This is my last little step before bed.\" Warm lamp light, handheld phone, calm",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "golden oil from a small amber bottle with no label"
      },
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "Afro-Latina woman in her 30s with big curly hair wearing a soft robe"
      }
    ]
  },
  "ugc-honest-review-ad": {
    "as": "reference",
    "prompt": "Vertical honest-review UGC video: @creator stands in a home kitchen, demonstrates @product, shows golden crispy fries to the phone camera, bites one and says, \"Honestly? I had my doubts, but I'm glad I gave this a try.\" Handheld phone, warm kitchen light, candid and funny",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a compact matte white air fryer with no logo"
      },
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a bearded white man in his 40s"
      }
    ]
  },
  "ugc-street-recommendation-ad": {
    "as": "reference",
    "prompt": "Vertical street-interview video: on a busy downtown sidewalk an off-screen interviewer holds a small handheld mic toward @creator, who taps @product and says, \"This one, it's honestly my favorite thing right now.\" Handheld camera, overcast daylight, candid street style",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a stylish Middle Eastern woman in her 20s wearing a trench coat"
      },
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "the small tan leather crossbody bag on her hip with no logo"
      }
    ]
  },
  "ugc-three-reasons-ad": {
    "as": "reference",
    "prompt": "Vertical UGC talking-head video: an energetic @creator stands in a bright tiled bathroom holding @product, counts on their fingers and says to the camera, \"Three reasons I switched: I love the look, I love using it, and it fits my routine.\" Handheld phone at eye level, bright daylight, upbeat and quick",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "Southeast Asian man in his 20s with wet hair"
      },
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a round pale green shampoo bar"
      }
    ]
  },
  "asmr-candle-unboxing-ad": {
    "as": "reference",
    "prompt": "Vertical ASMR unboxing, close top-down shot on a linen tablecloth: hands with neat nails open a kraft box, slowly crinkle back white tissue paper, lift out @product and tap it with a soft click. A whispering woman's voice says, \"Listen... there's something so satisfying about that sound.\" Crisp paper sounds, soft daylight, calm intimate mood",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a matte terracotta ceramic candle"
      }
    ]
  },
  "ugc-gym-bag-essentials-ad": {
    "as": "reference",
    "prompt": "Vertical what's-in-my-gym-bag UGC: @creator stands by a locker, unzips a black duffel bag, pulls out @product, holds it up for a closer look and says to their phone, \"Gym bag essential number one: I never leave home without this.\" Handheld phone, cool locker room light, energetic",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a fit white woman in her 30s in a cropped hoodie"
      },
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a flat silicone shaker bottle in coral"
      }
    ]
  },
  "ugc-travel-pouch-ad": {
    "as": "reference",
    "prompt": "Vertical pack-with-me UGC: a cheerful @creator sits cross-legged on a hotel bed beside an open carry-on, packs small toiletries alongside @product, neatly arranges everything to save space and says, \"This is the first thing I pack for every trip.\" Overhead handheld phone, bright hotel daylight, fun",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "Brazilian woman in her 20s"
      },
      {
        "name": "product",
        "label": "Your travel product",
        "kind": "product",
        "fallback": "a clear zip travel pouch with lilac trim"
      }
    ]
  },
  "perfume-splash-ad": {
    "as": "reference",
    "prompt": "@product stands on a wet black mirror surface; a crown of crystal-clear water splashes up around it in slow motion, droplets hanging in the air and catching a warm backlight. The camera slowly pushes in at bottle height, 100mm macro lens, glossy reflections, deep black background, luxurious and calm commercial mood, no text, no logo",
    "slots": [
      {
        "name": "product",
        "label": "Your perfume bottle",
        "kind": "product",
        "fallback": "A faceted glass perfume bottle filled with pale rose liquid"
      }
    ]
  },
  "luxury-watch-macro": {
    "as": "reference",
    "prompt": "Extreme macro product photo of @product resting on dark slate, the sapphire crystal catching a thin streak of light, tiny water droplets on the bezel. 100mm macro lens, shallow depth of field, precise specular highlights, moody low-key studio lighting, luxury catalog quality",
    "slots": [
      {
        "name": "product",
        "label": "Your watch",
        "kind": "product",
        "fallback": "a brushed steel automatic wristwatch with a deep green sunburst dial, clean index markers and no logo or wording on the dial"
      }
    ]
  },
  "coffee-pour-slow-motion": {
    "as": "reference",
    "prompt": "Slow-motion close-up of @product pouring from a matte copper kettle spout into a clear double-walled glass cup, the stream twisting and splashing, fine crema forming on top, wisps of steam rising into a warm sunbeam. Wooden counter, softly blurred cafe background, 85mm lens, shallow depth of field, rich brown and amber tones, cozy morning cafe commercial",
    "slots": [
      {
        "name": "product",
        "label": "Your coffee",
        "kind": "product",
        "fallback": "hot black coffee"
      }
    ]
  },
  "headphones-exploded-view": {
    "as": "reference",
    "prompt": "Exploded-view product render of @product, every part floating apart in neat alignment: ear cushions, drivers, circuit boards, tiny screws, the headband frame and fabric covers, each piece separated by small even gaps. Clean light gray backdrop, soft studio lighting, subtle shadows, precise industrial design visualization, photoreal materials, no logos or text",
    "slots": [
      {
        "name": "product",
        "label": "Your headphones",
        "kind": "product",
        "fallback": "over-ear wireless headphones in matte sand color"
      }
    ]
  },
  "floating-cosmetics-still": {
    "as": "reference",
    "prompt": "Playful beauty product photo of @product floating in midair against a soft peach backdrop with a few scattered powder particles. All products are unbranded with no text. Bright even studio light, gentle soft shadows, candy pastel color palette, crisp focus, modern beauty campaign look",
    "slots": [
      {
        "name": "product",
        "label": "Your makeup products",
        "kind": "product",
        "fallback": "an open pressed powder compact, two lipsticks in coral and berry, a mascara wand and a fluffy blush brush"
      }
    ]
  },
  "sports-drink-splash": {
    "as": "reference",
    "prompt": "@product bursts up through a wave of liquid matching the drink's color, ice cubes and citrus slices flying around it in slow motion, droplets frozen mid-air and glowing in hard white rim light. Dark gradient background, the camera tracks upward with the bottle, high-energy ultra-crisp commercial look, no text, no logo",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "An unlabeled clear bottle of electric blue sports drink"
      }
    ]
  },
  "sunlit-room-chair": {
    "as": "reference",
    "prompt": "Interior product photo of @product in an empty plaster-walled room, late morning sun streaming through a tall window and casting long crisp window-frame shadows across the floor and the chair, a small olive tree in a clay pot nearby, warm neutral palette, 35mm lens, calm Scandinavian furniture catalog mood",
    "slots": [
      {
        "name": "product",
        "label": "Your chair",
        "kind": "product",
        "fallback": "a curved oak lounge chair with oatmeal boucle upholstery"
      }
    ]
  },
  "sparkling-water-ad-poster": {
    "as": "reference",
    "prompt": "Bold graphic advertising poster for an invented sparkling water brand: @product bursting out of a splash of water with lime slices and ice cubes, bubbles everywhere. Huge stacked headline featuring the brand name printed on the can in chunky white sans serif across the top, bright coral background, punchy flat lighting, modern beverage campaign",
    "slots": [
      {
        "name": "product",
        "label": "Your drink can",
        "kind": "product",
        "fallback": "a tall chilled can in mint green with the word \"FIZZLO\" printed on it"
      }
    ]
  },
  "product-frozen-in-ice": {
    "as": "reference",
    "prompt": "Studio product photo of @product frozen inside a clear rough-cut block of ice, tiny trapped air bubbles and frost crystals around it, a few melting water drops on a frosted glass surface. Cool blue backlight glowing through the ice, crisp white rim light, 85mm lens, fresh, cold and refreshing skincare campaign",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a slim glass bottle of pale blue face toner with a blank label"
      }
    ]
  },
  "runway-walk-video": {
    "as": "reference",
    "prompt": "@model walks straight toward the camera down a glossy white runway wearing @outfit; camera flashes burst from both sides and the coat swings with each confident stride. The camera tracks backward at waist height, crisp show lighting, blurred audience in shadow, high fashion week energy",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "A tall model with deep brown skin and a short platinum crop"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "an oversized sculptural black trench coat and pointed boots"
      }
    ]
  },
  "neon-street-lookbook": {
    "as": "reference",
    "prompt": "Night street fashion photo of @model wearing @outfit and standing in a rain-wet alley, pink and cyan neon tubes in abstract shapes reflecting in the puddles, light mist in the air, 35mm lens at eye level, cinematic contrast, sharp subject with soft bokeh, editorial streetwear lookbook",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "a young East Asian man"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "a glossy black puffer jacket, wide cargo trousers and chunky boots"
      }
    ]
  },
  "tone-on-tone-studio-editorial": {
    "as": "reference",
    "prompt": "High fashion studio editorial of @model wearing @outfit, posed mid-stride against a seamless backdrop that matches the dominant color of the outfit. Tone-on-tone styling, soft large-source light, one long soft shadow on the floor, medium format look, minimal luxury magazine spread",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "a woman with a sleek low bun"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "an all-cream outfit consisting of an oversized tailored blazer, wide trousers and leather gloves"
      }
    ]
  },
  "paper-collage-fit-check": {
    "as": "reference",
    "prompt": "Paper cutout collage of a street outfit fit check: @model wearing @outfit, each clothing piece cut from printed paper with visible white cut edges and slight drop shadows, pasted on a beige kraft paper background with torn tape strips, doodled arrows and stars, playful handmade zine aesthetic",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "a woman"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "a striped knit sweater, plaid mini skirt, white socks and brown loafers"
      }
    ]
  },
  "flash-photo-night-look": {
    "as": "reference",
    "prompt": "Direct on-camera flash photo at night of @model wearing @outfit, leaning on a parked car on a dark city street. Harsh flash highlights, glossy skin, deep black background, candid after-party energy, 2000s digital camera look",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "a stylish woman in her 20s with box braids"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "a silver sequin mini dress, a leather jacket over her shoulders and chrome earrings"
      }
    ]
  },
  "rain-street-editorial": {
    "as": "reference",
    "prompt": "@model wearing @outfit walks slowly through heavy rain on a cobblestone street at blue hour, holding a closed clear umbrella at their side as raindrops bounce off their shoulders. The camera tracks beside them then slows as they look into the lens, wet reflections, moody cinematic fashion editorial",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "A man in his 40s with a silver beard"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "a long black rubberized raincoat and wide-leg trousers"
      }
    ]
  },
  "slow-motion-silk-fabric": {
    "as": "reference",
    "prompt": "Extreme slow motion of @model spinning in place as a huge length of sheer emerald silk chiffon swirls around them in wide flowing arcs, the fabric rippling and folding through the air like liquid. Black studio background, a single hard backlight making the silk glow, the camera slowly circles at mid height, elegant, hypnotic fashion film",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "a female model in a fitted black bodysuit"
      }
    ]
  },
  "mirror-selfie-fit-check": {
    "as": "reference",
    "prompt": "Casual mirror selfie fit check of @model wearing @outfit, holding a plain black phone that covers part of their face, standing in front of a tall arched mirror in a sunny apartment with plants and a wooden floor. Natural daylight, realistic phone photo look, relaxed outfit-of-the-day vibe",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "a young man with curly hair"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "an oversized cream cable-knit sweater, baggy light-wash jeans and white sneakers"
      }
    ]
  },
  "nineties-film-fashion": {
    "as": "reference",
    "prompt": "1990s fashion photo shot on 35mm color film of @model wearing @outfit, leaning against a pastel laundromat wall. Warm faded colors, soft film grain, a slight light leak at the edge, on-camera flash mixed with daylight, effortless minimalist 90s magazine look",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "a woman with a sleek middle-part bob"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "a satin slip dress over a white t-shirt, chunky platform sandals and tiny oval sunglasses"
      }
    ]
  },
  "retro-convertible-editorial": {
    "as": "reference",
    "prompt": "@model rides in the passenger seat of a vintage open-top convertible along a sunny coastal cliff road; the ends of the headscarf flutter in the wind as she laughs. The camera tracks alongside the car, blue sea below, warm golden light, 1960s Riviera film look",
    "slots": [
      {
        "name": "model",
        "label": "Your model",
        "kind": "character",
        "fallback": "A woman in her 50s with silver hair wearing a cream silk headscarf, cat-eye sunglasses and a red trench coat"
      }
    ]
  },
  "dramatic-rim-light-portrait": {
    "as": "reference",
    "prompt": "Low-key studio portrait of @model, face turned three-quarters, lit only by two strip lights behind them that carve a bright rim along their jaw, cheek and shoulders against a pure black background. 85mm lens, crisp detail, deep shadows, serious and powerful mood, fine art portrait",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a man in his 30s with dark skin and a short beard, wearing a black turtleneck"
      }
    ]
  },
  "beauty-dish-portrait": {
    "as": "reference",
    "prompt": "Beauty portrait of @model, chin slightly lowered, looking into the lens. Lit by a silver beauty dish above the camera with a white bounce card below, crisp round catchlights in the eyes, smooth light falloff, pale blush backdrop, 100mm lens, high-end cosmetics campaign close-up",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a woman in her 20s with freckles, glossy auburn waves, dewy skin and soft coral lips"
      }
    ]
  },
  "black-and-white-film-portrait": {
    "as": "reference",
    "prompt": "Black and white portrait shot on high-speed 35mm film of @model looking thoughtfully past the camera beside a rainy cafe window. Heavy visible film grain, rich blacks, soft window light on one side of their face, gentle vignette, 50mm lens, timeless documentary portrait",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "an older man in his 70s with deep wrinkles, wearing a wool flat cap and a tweed coat"
      }
    ]
  },
  "colored-gel-portrait": {
    "as": "reference",
    "prompt": "Studio portrait of @model, lit by two colored gels: hot magenta from the left and electric teal from the right, the colors meeting across the face in a soft blend, dark gray backdrop. Glossy skin highlights, 85mm lens, bold editorial album-cover look, sharp eyes, slight haze in the air",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a person with a shaved head and silver hoop earrings"
      }
    ]
  },
  "bright-office-team-headshot": {
    "as": "reference",
    "prompt": "Friendly corporate team headshot of @model, smiling naturally with relaxed shoulders, framed chest-up. A bright modern office behind them softly blurred, with glass walls and plants, soft window key light, clean even skin tones, 85mm lens, warm and approachable company website style",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a South Asian woman in her 40s with shoulder-length hair, wearing a navy blazer over a white top"
      }
    ]
  },
  "actor-headshot": {
    "as": "reference",
    "prompt": "Theatrical actor headshot of @actor, with an intense but open expression, eyes sharp and looking directly into the lens. Natural open shade light outdoors, a softly blurred brick wall background, 85mm lens at f/2, true-to-life skin texture, casting-ready headshot framing",
    "slots": [
      {
        "name": "actor",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a Latino man in his late 20s with tousled black hair and light stubble, wearing a plain charcoal t-shirt"
      }
    ]
  },
  "cozy-window-light-portrait": {
    "as": "reference",
    "prompt": "Cozy portrait of @model, sitting on a windowsill holding a mug of tea with both hands, soft overcast light from the window falling across their face, a gentle smile, raindrops on the glass, a warm lamp glow in the background, 50mm lens, soft film tones, calm and intimate",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a woman in her 30s with a curly afro, wearing an oversized oatmeal knit sweater"
      }
    ]
  },
  "instant-film-portrait": {
    "as": "reference",
    "prompt": "An instant film photo with a thick white border lying on a wooden table, showing a candid flash portrait of @model and @friend laughing cheek to cheek at a summer backyard party, string lights glowing behind them. Washed-out colors, soft vignette, slight chemical streaks near the edges of the print, nostalgic and warm, no writing on the border",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a person in their 20s"
      },
      {
        "name": "friend",
        "label": "Your friend",
        "kind": "character",
        "fallback": "their friend, also in their 20s,"
      }
    ]
  },
  "double-exposure-portrait": {
    "as": "reference",
    "prompt": "Artistic double exposure portrait: the side profile silhouette of @model blended with a misty pine forest and a flock of birds rising from the treetops, the forest filling her head and shoulders, clean white background around the silhouette, muted teal and charcoal tones, fine art photography style, soft seamless blending",
    "slots": [
      {
        "name": "model",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a woman with her hair in a high bun"
      }
    ]
  },
  "tea-packaging-mockup": {
    "as": "reference",
    "prompt": "Realistic packaging mockup, @product on a light oak table, a ceramic cup of tea and loose tea leaves beside them, soft window light, premium product photo",
    "slots": [
      {
        "name": "product",
        "label": "Your packaging",
        "kind": "product",
        "fallback": "a matte sage green tea box and a matching stand-up pouch, both printed with a delicate gold botanical leaf pattern and featuring a clean white label with the words \"HALO TEA\" in elegant serif letters"
      }
    ]
  },
  "brand-mascot-design": {
    "as": "reference",
    "prompt": "Friendly brand mascot character, @character, holding a wrench and giving a thumbs up, with a confident smile, simple bold shapes and a clear silhouette, smooth 3D cartoon render with soft shading, plain white background, cheerful and trustworthy",
    "slots": [
      {
        "name": "character",
        "label": "Your mascot",
        "kind": "character",
        "fallback": "a chubby round otter with big bright eyes wearing a blue work cap and orange overalls"
      }
    ]
  },
  "honey-jar-label-design": {
    "as": "reference",
    "prompt": "@product with a round kraft paper label, the label shows a small illustrated bee and honeycomb in black ink and the words \"GOLDEN HOLLOW\" in curved vintage serif letters, a wooden honey dipper beside it, sitting on a rustic table with wildflowers, warm morning light glowing through the honey, product photo",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a glass jar of golden honey"
      }
    ]
  },
  "product-anatomy-callouts": {
    "as": "reference",
    "prompt": "Product anatomy infographic, @product in a clean studio shot on a light gray background, thin white callout lines with small dots pointing to four key features, each with a short bold label: \"WATERPROOF\", \"LAPTOP SLEEVE\", \"PADDED STRAPS\", \"BOTTLE POCKET\", minimal modern layout, crisp product lighting",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "a rugged olive green hiking backpack"
      }
    ]
  },
  "character-turnaround-sheet": {
    "as": "reference",
    "prompt": "Character turnaround sheet of @character, shown four times side by side: front view, three-quarter view, side view and back view, same height and proportions in every view, neutral standing pose, clean cel-shaded animation style, plain light gray background",
    "slots": [
      {
        "name": "character",
        "label": "Your character",
        "kind": "character",
        "fallback": "a young woman explorer in her 20s with short black hair, a mustard field jacket, a leather satchel and tall brown boots"
      }
    ]
  },
  "six-panel-storyboard": {
    "as": "reference",
    "prompt": "Film storyboard sheet with six numbered panels in a 3x2 grid, gray marker sketch style with loose pencil lines: 1 wide shot of a rainy street, 2 @character holds an umbrella and hears something, 3 close-up of @pet under a bench, 4 she kneels and offers her hand, 5 the dog licks her hand, 6 both walk away under the umbrella, arrows for camera moves",
    "slots": [
      {
        "name": "character",
        "label": "Your character",
        "kind": "character",
        "fallback": "a woman"
      },
      {
        "name": "pet",
        "label": "Your pet",
        "kind": "character",
        "fallback": "a small wet dog"
      }
    ]
  },
  "costume-variations-sheet": {
    "as": "reference",
    "prompt": "Costume design sheet showing @character standing in four outfits side by side: a cozy knit sweater and jeans, a hooded travel cloak with a satchel, a sleek black evening gown, and practical mechanic overalls with a tool belt, identical face and pose in each, painterly concept art, small fabric swatches below each, plain cream background",
    "slots": [
      {
        "name": "character",
        "label": "Your character",
        "kind": "character",
        "fallback": "the same woman with a long silver braid and warm brown skin"
      }
    ]
  },
  "mascot-pose-sheet": {
    "as": "reference",
    "prompt": "Mascot pose sheet of @mascot, shown six times in a neat row on a white background: waving, jumping with joy, sleeping, holding an umbrella, thinking with a hand on chin, giving a thumbs up, consistent proportions and colors, clean 3D cartoon render, soft shadows",
    "slots": [
      {
        "name": "mascot",
        "label": "Your mascot",
        "kind": "character",
        "fallback": "a cute round white cloud character with rosy cheeks, tiny arms and legs and a small blue scarf"
      }
    ]
  },
  "four-panel-comic-strip": {
    "as": "reference",
    "prompt": "Four-panel comic strip in a row, clean ink lines and flat colors: panel 1 @character waters a small plant on a windowsill, panel 2 @pet stares at the plant, panel 3 @pet pushes the pot off the sill with a speech bubble \"OOPS\", panel 4 @character holds the empty pot with a speech bubble \"REALLY?\", while @pet looks innocent",
    "slots": [
      {
        "name": "character",
        "label": "Your character",
        "kind": "character",
        "fallback": "a woman"
      },
      {
        "name": "pet",
        "label": "Your pet",
        "kind": "character",
        "fallback": "an orange cat"
      }
    ]
  },
  "fantasy-cast-lineup": {
    "as": "reference",
    "prompt": "Character cast lineup of @cast standing side by side in front of a simple height chart, consistent painterly concept art style, full bodies, even lighting, neutral beige background",
    "slots": [
      {
        "name": "cast",
        "label": "Your cast",
        "kind": "character",
        "fallback": "five fantasy heroes (a tall elderly wizard with a staff, a stocky dwarf blacksmith with a red beard, a slim archer woman in green, a young knight in silver armor, and a small fox-like creature companion)"
      }
    ]
  },
  "creature-design-sheet": {
    "as": "reference",
    "prompt": "Creature design sheet for @creature, main three-quarter view on the left, side view in the middle, small detail studies on the right of the head, hooves and bark-like skin texture, a small human silhouette for scale, pencil and color concept art, cream paper",
    "slots": [
      {
        "name": "creature",
        "label": "Your creature",
        "kind": "character",
        "fallback": "a gentle forest beast, a large deer-like creature with mossy fur, branch antlers with tiny flowers and glowing amber eyes"
      }
    ]
  },
  "interior-architecture-photo": {
    "as": "reference",
    "prompt": "Interior architecture photograph of @room, soft morning light casting gentle shadows, wide-angle lens with straight verticals, calm neutral tones, design magazine quality",
    "slots": [
      {
        "name": "room",
        "label": "Your room",
        "kind": "photo",
        "fallback": "a bright minimal living room with a curved white plaster wall, a large floor-to-ceiling window looking onto a garden, a low linen sofa, an oak coffee table and a tall olive tree in a clay pot"
      }
    ]
  },
  "food-flat-lay-photo": {
    "as": "reference",
    "prompt": "Overhead flat lay food photograph of a brunch table, @dish in the center, torn sourdough bread, a bowl of yogurt with pomegranate seeds, two cups of coffee, a linen napkin and scattered herbs on a light stone surface, soft natural window light, vibrant colors, editorial food styling",
    "slots": [
      {
        "name": "dish",
        "label": "Your dish",
        "kind": "product",
        "fallback": "a cast iron pan of shakshuka with eggs and herbs"
      }
    ]
  },
  "documentary-portrait-photo": {
    "as": "reference",
    "prompt": "Documentary portrait photograph of @person standing on a wooden dock holding a coiled rope, fishing boats behind them, soft dawn light, direct calm gaze, natural skin texture, 50mm lens, muted colors, honest and dignified",
    "slots": [
      {
        "name": "person",
        "label": "Your photo",
        "kind": "character",
        "fallback": "a fisherman in his 60s with a weathered face and gray stubble, wearing a worn yellow rain jacket"
      }
    ]
  },
  "product-in-nature-photo": {
    "as": "reference",
    "prompt": "Premium product photograph of @product resting on mossy rocks beside a small forest stream, soft dappled sunlight through leaves, tiny water droplets on the glass, ferns and blurred trees behind, shallow depth of field, fresh green tones, luxury advertising look",
    "slots": [
      {
        "name": "product",
        "label": "Your product",
        "kind": "product",
        "fallback": "an unbranded clear glass perfume bottle with a smooth stone-shaped cap"
      }
    ]
  },
  "burger-build-slow-motion": {
    "as": "reference",
    "prompt": "Studio commercial shot on a matte black set: the bottom bun of @dish sits on a slate board, then the remaining ingredients drop onto it one by one in their original stacking order, finishing with the top bun, each layer bouncing slightly as it lands; sesame seeds and water droplets fly, slow motion, slow orbit, hard rim light, rich saturated colors",
    "slots": [
      {
        "name": "dish",
        "label": "Your burger",
        "kind": "product",
        "fallback": "a burger layered from bottom to top with a toasted bottom bun, a sizzling beef patty, a melting cheddar slice, crisp lettuce, tomato slices, red onion rings and a glossy sesame top bun"
      }
    ]
  },
  "restaurant-menu-hero-shot": {
    "as": "reference",
    "prompt": "Restaurant menu hero photo of @dish on a matte charcoal plate, set on a dark walnut table with a linen napkin and a glass of red wine blurred behind; soft directional window light from the left, 45-degree angle, shallow depth of field, rich warm tones, empty space on the right",
    "slots": [
      {
        "name": "dish",
        "label": "Your dish",
        "kind": "product",
        "fallback": "a sliced medium-rare seared steak fanned out with roasted baby carrots, charred broccolini and a glossy pan sauce, with flaky salt on top"
      }
    ]
  },
  "pool-drone-pull-back": {
    "as": "start",
    "prompt": "Drone shot that starts low over the calm turquoise surface of the infinity pool at @property, then pulls back and rises smoothly to reveal the whole property, its terraced gardens and the open sea glittering beyond; late afternoon golden light, gentle ripples on the pool, clean luxury real estate film look",
    "slots": [
      {
        "name": "property",
        "label": "Your property",
        "kind": "photo",
        "fallback": "a modern stone and glass house on a green hillside with two white loungers beside the pool"
      }
    ]
  },
  "office-space-tour": {
    "as": "start",
    "prompt": "Smooth gimbal walkthrough of @office: the camera glides past the desks and seating, then turns toward the meeting rooms and lounge, ending at the tall windows with a city view; clean daylight, white and wood palette, empty and tidy, commercial real estate film look",
    "slots": [
      {
        "name": "office",
        "label": "Your office",
        "kind": "photo",
        "fallback": "a bright modern open-plan office with rows of light oak desks, ergonomic chairs, hanging plants, a green moss wall, glass-walled meeting rooms and a lounge with soft sofas"
      }
    ]
  },
  "hotel-lobby-reveal": {
    "as": "start",
    "prompt": "Slow forward crane shot into @lobby: the camera glides past the seating area toward the glowing front desk at the far end, where a receptionist greets two guests; the camera rises gently as it moves, warm golden light, elegant and welcoming, luxury hospitality film",
    "slots": [
      {
        "name": "lobby",
        "label": "Your hotel lobby",
        "kind": "photo",
        "fallback": "a grand art deco hotel lobby with polished cream marble floors reflecting a huge tiered crystal chandelier, emerald velvet armchairs and brass side tables beside tall palms, and a curved walnut front desk"
      }
    ]
  },
  "neon-tunnel-music-video": {
    "as": "reference",
    "prompt": "Music video shot: @singer walks slowly toward the camera through a long tunnel of pink and electric-blue neon tubes, singing softly to the lens. The camera dollies backward at her pace, light streaks sliding over her face, light haze in the air, anamorphic flare, glossy pop look, dreamy synth-pop beat with a breathy vocal hook.",
    "slots": [
      {
        "name": "singer",
        "label": "Your singer",
        "kind": "character",
        "fallback": "a woman in her twenties with a cropped silver jacket and slicked-back hair"
      }
    ]
  },
  "rooftop-band-sunset-video": {
    "as": "reference",
    "prompt": "Wide music video shot of @band playing on a city rooftop at sunset: a drummer, a bassist, a guitarist and a lead singer at a vintage microphone. The camera cranes slowly around them as the sun sinks behind the skyline, warm orange backlight, lens flare, string lights swaying, 35mm film grain, energetic jangly guitar riff and live drums.",
    "slots": [
      {
        "name": "band",
        "label": "Your band",
        "kind": "character",
        "fallback": "a four-piece indie rock band"
      }
    ]
  },
  "parking-garage-rap-video": {
    "as": "reference",
    "prompt": "Vertical music video: @rapper performs straight to camera in an empty concrete parking garage at night, gesturing with the beat. Headlights from passing cars streak behind him as long red and white light trails. Low-angle handheld camera circles him, sodium lamps, wet floor reflections, gritty cinematic grade, hard-hitting trap beat with a confident rap verse.",
    "slots": [
      {
        "name": "rapper",
        "label": "Your rapper",
        "kind": "character",
        "fallback": "a Latino rapper in his twenties wearing an oversized black puffer jacket"
      }
    ]
  },
  "indie-folk-field-video": {
    "as": "reference",
    "prompt": "Indie folk music video: @singer sits on a wooden stool in a tall golden wheat field, strumming an acoustic guitar and singing softly. Wind ripples the wheat, dandelion seeds float past the lens, the camera slowly drifts closer at shoulder height. Late afternoon sun, warm faded film look, 16mm grain, gentle fingerpicked guitar and a warm vocal.",
    "slots": [
      {
        "name": "singer",
        "label": "Your singer",
        "kind": "character",
        "fallback": "a bearded singer-songwriter in a wool sweater"
      }
    ]
  },
  "opera-stage-aria": {
    "as": "reference",
    "prompt": "Grand opera music video shot: @singer stands alone center stage in an ornate gilded opera house, arms rising as she sings a powerful aria. A single spotlight follows her, velvet curtains and gold balconies behind, dust glowing in the beam. The camera starts wide from the stalls and slowly pushes toward her. Rich theatrical light, majestic and emotional.",
    "slots": [
      {
        "name": "singer",
        "label": "Your singer",
        "kind": "character",
        "fallback": "an East Asian soprano in her forties wearing a flowing crimson gown"
      }
    ]
  },
  "dj-booth-crowd-video": {
    "as": "reference",
    "prompt": "Club music video shot from behind a DJ booth: @dj raises one hand as the beat drops, and a packed crowd jumps in unison under sweeping green lasers and strobes. The camera pushes over her shoulder toward the crowd, confetti bursting from the ceiling, haze glowing, wide lens, festival energy, a house track with a huge bass drop.",
    "slots": [
      {
        "name": "dj",
        "label": "Your DJ",
        "kind": "character",
        "fallback": "a DJ with headphones around her neck"
      }
    ]
  },
  "alley-street-dance": {
    "as": "reference",
    "prompt": "Vertical dance clip: @dancer performs a fast, sharp hip-hop routine in a narrow brick alley at dusk, hitting every beat with footwork, body rolls and a quick spin. The camera is handheld at waist height and slides back as he advances. Neon shop glow, wet cobblestones, string lights overhead, crisp motion, energetic and confident.",
    "slots": [
      {
        "name": "dancer",
        "label": "Your dancer",
        "kind": "character",
        "fallback": "a Korean American dancer in his twenties wearing a yellow windbreaker and cargo pants"
      }
    ]
  },
  "ballroom-waltz-spin": {
    "as": "reference",
    "prompt": "@dancer and @partner waltz across a grand ballroom, her gown flaring out as he spins her. Crystal chandeliers glow above a polished parquet floor, the camera glides alongside them in a smooth steadicam arc. Warm golden light, soft bloom, romantic and graceful, a sweeping orchestral waltz in three-four time.",
    "slots": [
      {
        "name": "dancer",
        "label": "Your lead dancer",
        "kind": "character",
        "fallback": "A man in his thirties wearing a black tailcoat"
      },
      {
        "name": "partner",
        "label": "Your dance partner",
        "kind": "character",
        "fallback": "a woman in her thirties wearing a flowing sapphire gown"
      }
    ]
  },
  "beach-contemporary-dance": {
    "as": "reference",
    "prompt": "@dancer performs a slow, lyrical solo on wet sand at sunrise, reaching, turning and sweeping low as the fabric trails behind her in the wind. Gentle waves wash around her ankles, the camera glides in a wide arc at low height, mirror reflections on the wet sand. Soft pastel sky, backlit edges, graceful and emotional, cinematic slow motion.",
    "slots": [
      {
        "name": "dancer",
        "label": "Your dancer",
        "kind": "character",
        "fallback": "A contemporary dancer in a long flowing white dress"
      }
    ]
  },
  "robot-dance-popping": {
    "as": "reference",
    "prompt": "Vertical clip of @dancer doing a precise robot and popping routine on a city plaza at night: stiff mechanical arm waves, isolated head ticks, a smooth backslide glide. A small crowd films and cheers in the background. The camera holds a medium shot and slowly pushes in. Cool blue streetlight and warm shop windows, crisp and playful, a funky electronic beat with robotic sound effects.",
    "slots": [
      {
        "name": "dancer",
        "label": "Your dancer",
        "kind": "character",
        "fallback": "a street performer in a silver bomber jacket"
      }
    ]
  },
  "office-dance-break": {
    "as": "reference",
    "prompt": "Comedy dance clip in a bright open-plan office: @dancer jumps up from her desk and starts a groovy dance, and one by one four colleagues join in, spinning on chairs, sliding past printers, dancing in sync between the desks. The camera tracks sideways down the aisle. Clean daylight through big windows, sitcom warmth, fun and feel-good, an upbeat funk track with handclaps.",
    "slots": [
      {
        "name": "dancer",
        "label": "Your dancer",
        "kind": "character",
        "fallback": "a coworker in a blazer"
      }
    ]
  },
  "breakdance-freeze": {
    "as": "reference",
    "prompt": "Vertical slow-motion clip of @dancer performing on a circle of cardboard in a warehouse: she spins on her shoulders in fast windmills, then snaps into a one-handed freeze, legs locked in the air, and holds it perfectly still. A ring of onlookers gasps around her. Low-angle camera at floor level, hard side light, dust in the air, crisp detail, powerful and athletic.",
    "slots": [
      {
        "name": "dancer",
        "label": "Your dancer",
        "kind": "character",
        "fallback": "a b-girl in a red tracksuit"
      }
    ]
  },
  "couple-tango-night": {
    "as": "reference",
    "prompt": "@lead and @partner dance a dramatic Argentine tango on a cobblestone street at night under a string of warm bulbs: sharp head snaps, quick leg hooks, a slow dip as she leans back over his arm. The camera circles them slowly at hip height. Warm amber light, deep shadows, passionate and cinematic, shallow depth of field.",
    "slots": [
      {
        "name": "lead",
        "label": "Your lead dancer",
        "kind": "character",
        "fallback": "a man in a black vest"
      },
      {
        "name": "partner",
        "label": "Your dance partner",
        "kind": "character",
        "fallback": "a woman in a red dress"
      }
    ]
  },
  "secret-twin-reveal": {
    "as": "reference",
    "prompt": "Vertical micro-drama in a candlelit mansion hallway. @character opens a door and comes face to face with her identical twin, who has the same face and the same hair but is dressed in white. The twin in white smiles and says softly, \"Did they never tell you about me?\" Slow push in between the two faces, flickering warm candlelight, gothic and mysterious, a suspenseful string sting.",
    "slots": [
      {
        "name": "character",
        "label": "Your character",
        "kind": "character",
        "fallback": "a woman in a black dress"
      }
    ]
  },
  "skateboard-kickflip": {
    "as": "reference",
    "prompt": "Vertical skate clip in a sunny concrete skatepark: @skater pops a kickflip over a set of stairs, the board spinning beneath him, lands clean and rolls away raising a fist. The camera is a low fisheye that follows him from behind and swings around on the landing. Hard summer sunlight, palm shadows, crisp motion, raw street skate video look.",
    "slots": [
      {
        "name": "skater",
        "label": "Your skater",
        "kind": "character",
        "fallback": "a skater in a loose flannel shirt"
      }
    ]
  },
  "3d-cartoon-mascot": {
    "as": "reference",
    "prompt": "A 3D animated family-film style mascot render for a made-up juice bar called \"PIPPA JUICE\": @character giving a big thumbs up. Full-body front view on a clean soft mint background, the words \"PIPPA JUICE\" in bold rounded letters below it. Soft studio lighting, glossy materials, gentle shadows, polished character render.",
    "slots": [
      {
        "name": "character",
        "label": "Your mascot",
        "kind": "character",
        "fallback": "a cheerful round orange with tiny arms, white sneakers and a leaf on its head"
      }
    ]
  },
  "influencer-street-style": {
    "as": "reference",
    "prompt": "photorealistic portrait of an original social media influencer character: @creator wearing @outfit, on a city street at golden hour with soft background blur, half-body shot, looking at the camera with a relaxed smile, natural skin texture, sharp focus, 85mm lens, editorial social media photo, no text, no logos",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a woman in her mid-20s with brown skin and long box braids"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "oversized streetwear consisting of a boxy hoodie, cargo pants and chunky sneakers"
      }
    ]
  },
  "influencer-fitness-coach": {
    "as": "reference",
    "prompt": "photorealistic portrait of an original social media influencer character: @creator wearing @outfit, in a bright modern gym, full-body shot, standing with a natural pose, natural skin texture, sharp focus, 85mm lens, editorial social media photo, no text, no logos",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a man in his 30s with tan skin, a bleached buzz cut and fine-line tattoos on his forearms"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "a matching athletic set and running shoes"
      }
    ]
  },
  "influencer-quiet-luxury": {
    "as": "reference",
    "prompt": "photorealistic portrait of an original social media influencer character: @creator wearing @outfit, in a sunlit cafe with plants and soft window light, close portrait, looking at the camera with a confident expression, natural skin texture, sharp focus, 85mm lens, editorial social media photo, no text, no logos",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "a woman in her 40s with olive skin and voluminous natural curls"
      },
      {
        "name": "outfit",
        "label": "Your outfit",
        "kind": "product",
        "fallback": "quiet-luxury tailoring in camel and cream"
      }
    ]
  },
  "influencer-tech-reviewer": {
    "as": "reference",
    "prompt": "photorealistic portrait of @creator in a cozy living room with warm lamps, phone selfie at arm's length, candid and natural, natural skin texture, sharp focus, 85mm lens, editorial social media photo, no text, no logos",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "an original social media influencer character: a man in his mid 20s with medium skin tone, voluminous natural curls and round tortoiseshell glasses, wearing a black turtleneck and minimal silver jewelry"
      }
    ]
  },
  "influencer-silver-traveler": {
    "as": "reference",
    "prompt": "photorealistic portrait of @creator on a beach at sunset with warm rim light, half-body shot, looking at the camera with a relaxed smile, natural skin texture, sharp focus, 85mm lens, editorial social media photo, no text, no logos",
    "slots": [
      {
        "name": "creator",
        "label": "Your creator",
        "kind": "character",
        "fallback": "an original social media influencer character: a woman in her 60s with deep brown skin and a silver pixie cut, wearing a floral linen dress and carrying a woven straw bag"
      }
    ]
  },
  "influencer-anime-host": {
    "as": "reference",
    "prompt": "hand-painted anime style portrait of @character as a virtual social media host, against a seamless warm gray studio backdrop with soft key light, half-body shot, looking at the camera with a relaxed smile, clean lighting, detailed, appealing character design, no text, no logos",
    "slots": [
      {
        "name": "character",
        "label": "Your character",
        "kind": "character",
        "fallback": "an original social media influencer character: an androgynous person in their mid 20s with olive skin and long, soft brown waves, sporting a Y2K glam look with a metallic top, tinted sunglasses and glossy lips"
      }
    ]
  }
};
