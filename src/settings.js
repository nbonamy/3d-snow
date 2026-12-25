import * as camera from '@nbonamy/3d-engine-snow/camera.js'

// Keep the default view with older snow engines.
export function cameraSelector(group) {
  const { cameraModes, nextCameraMode } = camera
  if (!cameraModes || !nextCameraMode) return

  const key = 'alpenglow.camera'
  let mode = cameraModes[0]
  try {
    const saved = localStorage.getItem(key)
    if (cameraModes.includes(saved)) mode = saved
  } catch {
    // The selection still lasts for this page in private browsing.
  }
  function select(next, save = true) {
    mode = next
    group.querySelector('input[value="' + mode + '"]').checked = true
    if (!save) return
    try {
      localStorage.setItem(key, mode)
    } catch {
      // Storage may be disabled.
    }
  }
  select(mode, false)
  group.onchange = (event) => select(event.target.value)
  group.hidden = false
  return {
    get mode() {
      return mode
    },
    cycle: () => select(nextCameraMode(mode)),
  }
}
