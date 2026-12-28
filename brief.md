# Game Brief: APA ASHBE!

## In your words
> # Game Development Master Prompt — "APA ASHBE! 😂"
> ## A Funny Bangladeshi Political Satire Endless Chase Game
>
> Act as a senior Three.js game developer, gameplay programmer, cartoon animation specialist, and arcade game designer.
>
> Your task is to transform my existing Three.js project into a funny, sarcastic, highly entertaining 3D arcade game inspired by Bangladeshi political satire.
>
> The game should be extremely easy to play, funny to watch, and addictive enough that players want to keep playing.
>
> # 1. GAME CONCEPT
>
> **Game Name:** APA ASHBE! (আপা আসবে!)
>
> The player controls a funny cartoon character carrying a broom.
>
> The environment is inspired by everyday Bangladeshi locations:
> - Local bus stands.
> - Buses and minibuses.
> - Narrow city streets.
> - Tea stalls.
> - Street corners.
> - Market areas.
> - University campus surroundings.
>
> Several cartoon characters are hiding behind buses, walls, shops, and other environmental objects.
>
> When the player approaches them, they notice the player and start running away.
>
> The player chases them and tags them with the broom.
>
> When tagged, the characters perform exaggerated comedic reactions and shout:
>
> **"আপা আসবে! আপা আসবে!"**
>
> The game must continue endlessly. Catching one character must NEVER end the game.
>
> Keep the political references fictional and satirical, with exaggerated cartoon characters rather than realistic depictions of identifiable individuals.
>
> # 2. VISUAL STYLE
>
> Create a colorful, polished, exaggerated 3D cartoon environment.
>
> Visual requirements:
> - Funny character proportions.
> - Oversized facial expressions.
> - Comedic running animations.
> - Exaggerated scared reactions.
> - Colorful Bangladeshi street environments.
> - Detailed buses, tea stalls, shops, and walls.
> - Smooth character animations.
> - Good lighting and shadows.
> - Cinematic but lightweight rendering.
>
> The game should look like a polished casual mobile arcade game, not a realistic violence simulator.
>
> # 3. PLAYER CHARACTER
>
> The player must:
> - Have a cartoon character model.
> - Carry a visible broom.
> - Run smoothly.
> - Rotate naturally toward movement direction.
> - Have a funny broom-swing animation.
> - Have a short celebratory animation after successfully tagging someone.
>
> # 4. ENEMY / NPC BEHAVIOR
>
> Create multiple NPC characters with simple AI states:
>
> 1. HIDING
>    - NPC stays behind objects.
>    - NPC occasionally looks around.
>
> 2. DETECTED
>    - When the player approaches, NPC notices them.
>    - Show a funny surprised facial expression.
>
> 3. RUNNING
>    - NPC runs away from the player.
>    - NPC avoids nearby obstacles.
>    - NPC occasionally changes direction.
>
> 4. CAUGHT
>    - Player successfully tags the NPC.
>    - Play a funny reaction animation.
>    - Show a random Bengali dialogue.
>
> 5. RESPAWNING
>    - Remove the caught NPC.
>    - Spawn another NPC in a different hiding location.
>
> The AI must be simple and lightweight.
>
> # 5. FUNNY BENGALI DIALOGUE SYSTEM
>
> Create a randomized dialogue system.
>
> Possible dialogues:
>
> - "আপা আসবে! আপা আসবে!"
> - "ভাই, ভুল বুঝতেছেন!"
> - "আমি কিছু করি নাই!"
> - "আমার নেতা কোথায়?"
> - "ভাই, একটু কথা শুনেন!"
> - "আমি শুধু চা খাইতে আসছিলাম!"
> - "আমাকে ছেড়ে দেন!"
> - "আমি রাজনীতি করি না!"
> - "ভাই, ফোনটা ধরেন!"
> - "আজকে আর মিটিং করব না!"
>
> Display dialogue in colorful speech bubbles above NPC characters.
>
> Add funny voice sound effects if audio assets are available.
>
> # 6. GAMEPLAY MECHANICS
>
> Keep the gameplay extremely simple.
>
> Controls:
>
> Desktop:
> - WASD / Arrow Keys = Movement.
> - Space = Broom action.
>
> Mobile:
> - Virtual joystick = Movement.
> - Large broom button = Action.
>
> The broom action should use a forgiving proximity-based tagging system.
>
> When an NPC is within a reasonable distance and the player presses the action button, the NPC is tagged.
>
> Do not require precise aiming or complicated combat mechanics.
>
> # 7. ENDLESS GAMEPLAY SYSTEM
>
> This is the most important requirement.
>
> The game must never stop after catching one NPC.
>
> Implement:
> - Continuous NPC spawning.
> - Random hiding positions.
> - Random dialogue selection.
> - Increasing NPC variety.
> - Score accumulation.
> - Continuous gameplay.
>
> Start with 3–5 NPCs.
>
> Maintain a reasonable number of active NPCs for performance.
>
> Every successful tag:
> - Adds 10 points.
> - Plays a funny animation.
> - Shows a random dialogue.
> - Spawns a replacement NPC.
>
> There must be no mandatory final level.
>
> # 8. COMEDY FEATURES
>
> Add the following funny mechanics:
>
> **Fake Innocent Mode**
> NPC pretends to be innocent when the player approaches.
>
> **Dramatic Reaction**
> After being tagged, NPC performs an exaggerated dramatic animation.
>
> **Excuse Generator**
> Every tagged NPC receives a random Bengali excuse.
>
> **Leader Calling**
> Occasionally an NPC runs while shouting:
> "ভাই, আমাকে বাঁচান!"
>
> **Funny Combo**
> Tag multiple NPCs consecutively to increase the score multiplier.
>
> # 9. UI DESIGN
>
> Create a polished arcade-style interface.
>
> Main screen:
> - Game title: APA ASHBE!
> - Start Game button.
> - Funny cartoon background.
> - Sound toggle.
>
> Gameplay HUD:
> - Current score.
> - NPCs tagged.
> - Combo multiplier.
> - Pause button.
> - Funny dialogue notifications.
>
> Game over should only happen if an actual game-ending condition is introduced, such as a timer or optional challenge mode. The default mode must be endless.
>
> # 10. AUDIO
>
> Add:
> - Funny running sound effects.
> - Broom swinging sound.
> - Cartoon tagging sound.
> - NPC surprised sound.
> - Bengali dialogue voice clips.
> - Background comedic music.
>
> Audio must have independent volume controls and a mute option.
>
> # 11. TECHNICAL REQUIREMENTS
>
> Use:
> - Three.js.
> - JavaScript or TypeScript according to the existing project.
> - Existing project architecture wherever possible.
> - Rapier physics only if needed.
> - AnimationMixer for character animations.
> - Efficient object management.
> - InstancedMesh where appropriate.
> - Proper NPC lifecycle management.
>
> Implement:
> - Frame-rate-independent movement.
> - Delta-time-based animation.
> - Collision detection.
> - NPC state machines.
> - Spawn/despawn management.
> - Mobile responsive controls.
> - Performance optimization.
>
> Target smooth performance on ordinary Android phones and desktop browsers.
>
> # 12. DEVELOPMENT RULES
>
> Before implementing anything:
>
> 1. Inspect the entire existing project.
> 2. Understand the existing Three.js scene and architecture.
> 3. Identify existing reusable components.
> 4. Do not unnecessarily rewrite working code.
> 5. Create a clear implementation plan.
> 6. Implement the game in small, testable phases.
> 7. Test each phase before proceeding.
> 8. Fix runtime errors before moving forward.
>
> Do not create fake functionality or placeholder interactions and claim the game is complete.
>
> # 13. FINAL OBJECTIVE
>
> Deliver a fully playable, funny, colorful, Bangladeshi political satire arcade game.
>
> The player should be able to:
> - Explore a Bangladeshi-inspired street.
> - Find hidden NPCs.
> - Chase running NPCs.
> - Tag them with a broom.
> - Enjoy random hilarious Bengali dialogues.
> - Earn points.
> - Continue playing endlessly.
>
> **Core design philosophy:**
>
> EASY TO PLAY. HARD TO STOP LAUGHING.
>
> The game should prioritize comedy, smooth gameplay, accessibility, and replayability over complicated mechanics.

**Pitch:** Chase panicking cartoon loudmouths through a Bangladeshi street with a broom, and hear every ridiculous excuse they shout.

**Genre:** 3D arcade chase, endless

**Controls:** WASD or arrow keys to move, Space to swing the broom; on phones, a virtual joystick and a large broom button

**Question:** Is chasing and tagging still funny after five minutes? *(guessed)*

**Hooks:** Bengali excuses, the dramatic reactions, and characters pretending to be innocent

**Intent:** no goal to reach (you said) · soft or no failure (you said)

After play:

> now extend the prototopy feature
>
> ## FEATURE UPDATE: BANGLADESHI POLITICAL SATIRE RANDOM EVENTS
>
> Extend my existing "APA ASHBE!" Three.js game with an endless random political comedy event system.
>
> IMPORTANT: Do not rewrite the existing game. Inspect the existing code and integrate these features into the current architecture.
>
> ### Implement these random events:
>
> 1. Return Date Generator
> 2. Benapole Gate Problem
> 3. Funny Press Conference
> 4. Leader Is Calling
> 5. Missing Suitcase
> 6. Date Countdown Reset
> 7. Breaking News Van
> 8. VIP Convoy
> 9. Fictional Gatekeeper
> 10. Speech Competition
> 11. Rumour Market
> 12. Endless Announcement
>
> ### Event System Requirements
>
> - Randomly trigger an event every 45–60 seconds.
> - Never interrupt the player's movement controls.
> - Show a clear event notification.
> - Give each event a unique animation, sound effect and Bengali dialogue.
> - Allow the player to complete event-specific objectives.
> - Reward successful completion with bonus points.
> - Ensure events do not overlap in a confusing way.
> - Use cooldowns to prevent repetitive events.
> - Make events progressively more varied, not necessarily harder.
> - Keep gameplay endless.
> - Use fictional characters and environments for political satire.
>
> ### Technical Requirements
>
> Implement:
> - RandomEventManager
> - EventStateMachine
> - EventCooldownManager
> - DialogueManager
> - EventRewardManager
>
> Use modular code and reuse existing NPCs, animations, UI and environment assets.
>
> ### Quality Requirements
>
> - All Bengali text must render correctly.
> - Use Unicode-compatible fonts.
> - Optimize for Android mobile browsers.
> - Maintain smooth performance.
> - Add sound and mute controls.
> - Avoid placeholder event functionality.
> - Test every event individually before integrating it into the endless gameplay loop.
>
> The result should feel like a funny, unpredictable Bangladeshi cartoon arcade game.

## Look and references
- Look: colourful, polished, exaggerated 3D cartoon with big heads, huge eyes and mouths, and tiny fast legs; warm afternoon light and cool shadows *(light guessed)*; every figure drawn, no emoji, no plain circles.
- Palette: the player is brightest, buses and shop signs are saturated, the road and walls stay calmer. *(guessed)*
- Signature: hand-painted bus and rickshaw art patterns on buses, stalls and menus. *(guessed)*
- References: none given.
- View: 3D · Camera: follows from behind and above, tilted down so hiding spots are readable. *(guessed)*

## First minute
You start at the bus stand and see a head peeking out from behind a bus. You step closer, its eyes pop, and it bolts. You chase it past the tea stall and swing: it flops dramatically and shouts "আপা আসবে! আপা আসবে!" Next, a man calmly sipping tea insists he doesn't do politics, until you get close. Tagging him quickly starts your first combo. *(guessed)*

## Challenge
The first catch is easy. After about a minute, faster and trickier characters join: zigzaggers, fakers and leader-callers. The only thing you can lose is your combo, when its timer runs out. *(guessed)*

## Core loop
- Spot someone hiding, get close, and they panic and run
- Chase and swing: a reaction, an excuse and points
- Tag again quickly: a higher multiplier
- A replacement hides somewhere else, and it repeats forever

## Goal & fail state
- Beat your own best score and combo. *(guessed)* There is no game over.

## Features
- [x] One connected street: bus stand, tea stall, narrow lane, market corner, campus gate
- [x] Player with a broom: run, funny swing, celebration
- [x] 3-5 active characters who hide, notice, run, get caught and get replaced, endlessly
- [x] 5 character types, each with its own shape and way of running *(number guessed)*
- [x] Comedy: speech bubbles, excuses, fake innocent, leader calling, dramatic reactions
- [x] Score (10 x combo), tag count, best score, title screen and pause
- [ ] Sound effects, music, separate volumes and mute, with gibberish cartoon voices (thin stand-in)
- [x] Random events every 45-60 seconds: twelve kinds, each with its own task, props, sound and Bengali lines, bonus points and a streak
- [x] The game's own Bengali font, so the words look the same on every phone

## Your systems
- Endless chase and respawning · in the slice
- Bengali dialogue and excuses · in the slice
- Combo · in the slice
- Random events: manager, states, cooldowns, dialogue, rewards · in the slice
- Bengali voice clips · thin stand-in *(guessed)*
- Timer or challenge mode · later *(guessed)*

## Keep
-

## Avoid
- Real, identifiable people
- Realistic violence
- Precise aiming or complicated combat mechanics
- A catch that ends the game, or a mandatory final level
- Fake functionality or placeholder interactions
- Real party names, symbols or slogans *(guessed)*

## Out of scope
- Recorded Bengali voices: change it after play, once there are recordings
- Timer or challenge mode: change it after play
- More maps: grow it
- Online leaderboard: needs a server, not built yet

## Build order
1. The complete endless chase on one street, with score and combo
2. Comedy behaviours and character types
3. Menus, sound, touch controls and phone performance

---
**Kill condition:** the chase stops being funny after two rounds of tuning *(guessed)*

**Who it's for / what they feel:** Bangladeshi casual players who want a quick laugh *(guessed)*

**Games you love / don't:** none given
