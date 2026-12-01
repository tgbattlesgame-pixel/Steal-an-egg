# STEAL AN EGG — Season 1

A browser-based real-time multiplayer 3D game starter, designed for deployment on Render.

## Included
- Three.js 3D world with 8 biomes and central Safezone
- Multiplayer player presence using Socket.IO
- Six egg rarities: NORMAL, RARE, LEGENDARY, SECRET, ETERNAL, DIVINE
- Mutations: GOLDEN, RAINBOW, VOID, ELECTRIC, COSMIC, DIAMOND
- Pick up eggs, Guardian chase, deposit in Safezone
- Catch rules: same biome = Guardian returns egg to origin; different biome = egg drops
- 4x / 8x / 16x / 32x run-speed controls
- Admin login, global broadcasts, Admin Abuse event triggers, egg spawning, Season 1 announcement
- Three-minute Season 1 intro/cinematic title sequence with a scripted rivalry beat featuring the player and THEGAMERadept
- Render Blueprint file

## Deploy to Render
1. Extract this ZIP.
2. Push the folder contents to a GitHub repository.
3. In Render, choose **New + → Blueprint** and connect the repository. Or create a **Web Service** with:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
4. Add environment variable `ADMIN_PASSWORD` with a strong private password.
5. Deploy. Open the generated `onrender.com` URL.

## Important notes
- Use a persistent disk on Render if you want `world-save.json` to survive service restarts. Attach a disk mounted at `/opt/render/project/src` or change `SAVE_FILE` to a path on the mounted disk.
- The free Render instance may sleep when idle. For always-on real-time multiplayer, use a paid always-on instance.
- This is a playable first release foundation. The intro currently uses an animated cinematic title sequence and in-world 3D placeholder avatars; custom character models, bespoke 3-minute fight choreography, final music, polished art assets, anti-cheat, accounts, and durable database-backed player inventories are follow-up production work.
- Admin treadmill controls are visible in the HUD as requested; server accepts them as speed multipliers. They are not physical treadmill props yet.
- Admin password must be set in Render. The fallback `change-me` intentionally cannot authenticate.
