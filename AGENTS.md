# Ownership

3D Snow owns Alpenglow's courses, park layouts, scenery, competition rules, HUD, records and multiplayer. Resolve the course here and pass it to the snow engine. Keep gate penalties, finish timing and route selection in `src/run.js`.

3D Snow Engine owns `../3d-engine-snow`. Request shared changes there for riding physics, landings, equipment, animation, snow surfaces, spray, weather, the follow camera and ride sounds. Consume its public package exports in this game. Keep changes that depend on a particular course in the course data. Serre Che uses the same package and owns its own resort and game rules.

Test Alpenglow's rules, courses and player interactions here. Keep tests of shared mechanics and rendering in the snow engine. A game test can ride a real course to check a jump or a shortcut, while the engine tests cover how takeoff and steering work.

# Local development

Keep `@nbonamy/3d` and `@nbonamy/3d-engine-snow` pinned to full GitHub commit SHAs over HTTPS in both manifests. A clean checkout needs only `npm ci` and `npm run dev`.

To work on the engines alongside Alpenglow, link both sibling checkouts from the game root.

```sh
npm --prefix ../3d ci
npm --prefix ../3d-engine-snow ci
npm ci
npm run engine:local
npm run dev
```

- Check the active engines with `node -p "require.resolve('@nbonamy/3d')"` and `node -p "require.resolve('@nbonamy/3d-engine-snow/run.js')"`. Linked paths point to the two sibling checkouts.
- The override only changes `node_modules`. Running `npm ci` restores both pinned engines. Restart Vite after switching.
- The snow engine's Vite plugin deduplicates both peers. Compare the `snow-engine` meta tag in production builds to check that two games use the same snow code.
