import { createModelBuilder } from '@nbonamy/3d'
import { followCamera } from '@nbonamy/3d-engine-snow/camera.js'
import { skyline, staticScenery } from '@nbonamy/3d-engine-snow/lookout.js'
import { grooming } from '@nbonamy/3d-engine-snow/grooming.js'
import { rider } from '@nbonamy/3d-engine-snow/rider.js'
import { track, stripIndices, plume, powder } from '@nbonamy/3d-engine-snow/spray.js'
import { alpineSky, alpineSkyWGSL, mountainFaces, panoramaSky } from '@nbonamy/3d-engine-snow/terrain.js'
import { applyWeather, createSnowEngine, snowRendering } from '@nbonamy/3d-engine-snow/weather.js'
import { wayfinding } from './directions.js'
import { nightRun } from './tour/hirafu.js'
import { mountain } from './mountain.js'
import { parkSigns } from './park-art.js'
import { signage } from './tour/signs.js'
import { resort } from './tour/resort.js'
import { ghostOpacity, ghostPose } from './ghost.js'

const light = {
  cape: {
    sun: [-0.69, 0.21, -0.69],
    sunlight: [3.65, 1.79, 0.99],
    skyTint: [0.55, 0.55, 0.94],
    ambient: 0.38,
    haze: [0.29, 0.275, 0.36],
    glow: 0.62,
  },
  birch: {
    sun: [-0.72, 0.4, -0.57],
    sunlight: [3, 2.45, 1.61],
    skyTint: [0.51, 0.75, 1],
    ambient: 0.57,
    haze: [0.5, 0.64, 0.73],
    glow: 0.8,
  },
  gorge: {
    sun: [-0.68, 0.56, -0.47],
    sunlight: [3.36, 1.96, 1.09],
    skyTint: [0.68, 0.6, 1],
    ambient: 0.54,
    haze: [0.55, 0.31, 0.29],
    glow: 0.44,
  },
  bell: {
    sun: [-0.48, 0.32, -0.8],
    sunlight: [0.58, 0.36, 0.53],
    skyTint: [0.25, 0.38, 0.94],
    ambient: 0.36,
    haze: [0.056, 0.082, 0.21],
    glow: 0.12,
  },
}

function backdrop(id, terrain, clear) {
  if (terrain) return { sky: alpineSky(terrain.sun, clear), skyWGSL: alpineSkyWGSL(terrain.sun, clear) }
  if (!light[id]) return panoramaSky()
  return panoramaSky({
    haze: light[id].haze,
    zenith: id === 'bell' ? [0.012, 0.034, 0.14] : [0.19, 0.34, 0.61],
  })
}

export function createView(canvas, onCanvasChange) {
  const engine = createSnowEngine(canvas, { resolutionKey: 'alpenglow.resolution', onCanvasChange })
  let current
  addEventListener('resize', () => current?.resize())
  async function load(course, onProgress, weather = 'sunny', night = false, ride = 'board', multiplayer = false) {
    const view = await loadCourse(engine, course, onProgress, weather, night, ride, multiplayer)
    current = view
    view.resize()
    return view.draw
  }
  return { load, getResolution: engine.getResolution, setResolution: engine.setResolution }
}

async function loadCourse(engine, course, onProgress, weather, night, ride, multiplayer) {
  const { id, terrain } = course
  const expedition = course.settings?.expedition
  const masts = (id === 'hirafu' || course.stadium) && nightRun(course)
  const signs = terrain ? signage(course) : course.stadium && parkSigns()
  const piste = expedition ? null : grooming(course, weather)
  const palette = light[id]
  const spray = powder(Math.random, weather, night, 1, piste)
  const tracks = multiplayer ? 2 : 1
  const rivalSpray = powder(Math.random, weather, night, multiplayer ? 1 : 0.24, piste)
  let player, windowCourse, trace, opponent, rivalTrace, scenery
  if (terrain?.peaks) {
    const { summit, peaks } = terrain
    Object.assign(terrain, skyline(course.ground, peaks, { summit, ridgeFloor: course.settings.ridgeFloor }))
  }
  const world = {
    build() {
      const b = createModelBuilder(64, { seed: 67 })
      trace = track(b, 0, piste)
      if (multiplayer) rivalTrace = track(b, 1, piste)
      const setup = terrain
        ? resort(b, course, night, signs.panel, tracks, piste)
        : mountain(b, tracks * stripIndices, course, piste, signs?.panel, night)
      if (!course.stadium) wayfinding(b, course, night, weather === 'fog')
      if (masts) masts.build(b, night)
      player = rider(b, ride)
      if (multiplayer) opponent = rider(b, ride, true)
      const model = b.finish()
      if (terrain?.peaks) scenery = staticScenery(model, tracks, terrain)
      windowCourse = setup(model)
      windowCourse(0, 0, 0, -4, 0)
      return model
    },
    ...backdrop(id, terrain, expedition),
    aperture: 0,
    environment: { center: [0, 2, 0], resolution: 64 },
    lighting: {
      sun: [-0.59, 0.282, -0.76],
      sunlight: [2.97, 2.26, 1.62],
      skyTint: [0.44, 0.68, 1.03],
      ambient: 0.46,
      shadowRadius: 39,
      exposure: expedition ? 0.95 : 1.04,
    },
    textures: {
      sprite: plume(),
      sky: palette ? id + '.webp' : 'peaks.webp',
      cutout: id === 'hirafu' ? new URL('./tour/data/birches.webp', import.meta.url).href : 'conifers.webp',
      snow: 'powder.webp',
      stone: 'rock.webp',
      cliff: id === 'gorge' ? 'sandstone.webp' : 'cliff.webp',
      nylon: 'nylon.webp',
      ice: 'ice.webp',
    },
    rendering: {
      camera: { near: 0.14, far: 180, fov: 53 },
      ...snowRendering({ ride }),
      cliff: id === 'gorge' ? { tileSize: 10, relief: 1.25 } : { tileSize: 6.1, relief: 1.85 },
      haze: { color: [0.302, 0.4, 0.566], density: 0.00355, sunGlow: 0.82 },
      hemisphere: 0.71,
      shadow: { size: 2048, distance: 76, near: 0.1, far: 155 },
      motionBlur: 0.18,
      temporal: false,
      volumetrics: false,
      occlusion: { strength: 0.91 },
    },
  }
  const { materials } = world.rendering
  if (signs) {
    // Both expeditions also have ice in their custom glacier scenery.
    if (!expedition && !course.settings?.crags?.some((crag) => crag[5])) delete materials.types.ice
    if (piste) {
      world.textures.corduroy = 'corduroy.webp'
      materials.surfaces.push(piste.surface, { id: 20, roughness: 0.74 })
    }
    world.textures.signs = signs.texture
    materials.surfaces.push({
      id: 30,
      texture: 'signs',
      roughness: 0.65,
      emission: night ? 0.5 : 0.08,
    })
  }
  if (terrain) {
    world.rendering.basicSky = true
    delete world.textures.sky
    world.textures.landscape = new URL(`./tour/data/${id}.webp`, import.meta.url).href
    if (expedition) {
      mountainFaces(materials, {
        id: 28, texture: 'landscape', altitude: [2020, 2540], distance: [450, 4100],
      })
    } else {
      materials.surfaces.push({ id: 28, texture: 'landscape', roughness: 0.89 })
    }
    Object.assign(world.lighting, {
      sun: terrain.sun,
      sunlight: expedition ? [2.4, 2.02, 1.62] : [3.05, 2.23, 1.55],
      skyTint: [0.46, 0.658, 1.04],
      ambient: 0.44,
    })
    world.rendering.haze = {
      color: [0.41, 0.56, 0.78],
      density: {
        hirafu: 0.000036, zermatt: 0.000066, remarkables: 0.000031,
        everest: 0.000048, montblanc: 0.000055,
      }[id] ?? 0.000104,
      sunGlow: 0.27,
    }
    // Keep windows and signs distinct from their backing 13 km down the valley.
    world.rendering.camera = { near: id === 'caron' ? 0.68 : 0.2, far: terrain.sight ?? 10800, fov: 53 }
  } else if (course.stadium) {
    world.lighting.sun = [-0.78, 0.48, -0.46]
    world.rendering.haze.density = 0.0048
  } else {
    materials.surfaces.push({ id: 27, texture: 'ice', roughness: 0.48, relief: 0.022 })
  }
  if (palette) {
    const { haze, glow, ...lighting } = palette
    Object.assign(world.lighting, lighting)
    world.rendering.haze = { color: haze, density: id === 'birch' ? 0.0044 : 0.0032, sunGlow: glow }
  }
  applyWeather(world, {
    weather,
    night,
    masts,
    multiplayer,
    tint: id === 'bell' ? [0.12, 0.17, 0.32] : undefined,
  })
  const scene = await engine.load(world, { onProgress })
  const follow = followCamera({
    course, ride, multiplayer, gradeFactor: id === 'hirafu' ? 0.74 : undefined, clearValley: expedition,
  })

  function resize() {
    scene.resize(innerWidth, innerHeight, { maxDpr: 1.8, maxPixels: 2350000 })
  }

  let showingGhost = false
  function draw(r, t, delta, brake, ghost, other, playing = false, cameraMode = 'follow', lookout) {
    const pose = follow.begin(scene, r, !!lookout, lookout ? 'follow' : cameraMode)
    let extra
    if (multiplayer) {
      const rival = follow.project(other)
      const dx = rival.x - pose.x,
        ds = rival.s - pose.s
      const ahead = dx * Math.sin(pose.heading) + ds * Math.cos(pose.heading)
      const beside = dx * Math.cos(pose.heading) - ds * Math.sin(pose.heading)
      // Passing riders share snow but never collide or block the follow camera.
      const close = ride === 'sled' ? 1.1 : 0.66
      const clear = ahead > close || Math.abs(beside) > close
      const visible = ahead > -3 && ahead < 180 && clear
      const rivalSpread = opponent.animate(scene, visible ? rival : null, t)
      rivalTrace(scene, other, rivalSpread)
      if (visible) extra = rivalSpray(null, other, t, delta, other.braking > 0.3, rivalSpread)
    } else if (ghost || showingGhost) {
      const replay = !lookout && ghost && !r.finished && ghostPose(ghost.frames, course, r.time, ride)
      const copy = replay && follow.project(replay)
      const opacity = copy ? ghostOpacity(pose, copy) : 0
      if (opacity > 0) {
        scene.setTranslucentCopies(player.ghostParts(copy), { opacity, color: [0.12, 0.83, 1.65] })
        // A faint wake connects the ghost to the snow without cutting tracks.
        extra = rivalSpray(null, replay, t, delta, replay.braking > 0.3).slice(-100)
        for (const p of extra) p.opacity *= opacity
      } else if (showingGhost) scene.setTranslucentCopies([])
      showingGhost = opacity > 0
    }
    const spread = player.animate(scene, lookout ? null : pose, t)
    if (lookout) scene.setSprites([])
    else {
      trace(scene, r, spread)
      spray(scene, r, t, delta, brake, spread, extra)
    }
    follow.update(scene, r, pose, t, delta, other, windowCourse)
    if (lookout) lookout.aim(scene.camera, scenery, scene.uniforms.cutoutMap?.value?.image)
    else scene.camera.near = world.rendering.camera.near
    scene.camera.updateProjectionMatrix()
    if (night && scene.uniforms.fixtureDirection) {
      if (masts) masts.follow(scene.uniforms, r.s)
      follow.aimLamp(scene.uniforms, r, pose)
    }
    scene.render(t, false, playing && !lookout)
    lookout?.label(scene.camera)
    return scene
  }
  return { resize, draw }
}
