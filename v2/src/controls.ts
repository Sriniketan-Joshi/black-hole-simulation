import { OrbitCamera } from './camera';

const DRAG_DEG_PER_PIXEL = 0.25;
const ZOOM_PER_WHEEL_UNIT = 0.0015;

/** Mouse/touch orbit controls. Calls onChange whenever the camera moves. */
export function attachOrbitControls(canvas: HTMLCanvasElement, camera: OrbitCamera, onChange: () => void): void {
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    // Drag right -> camera swings left around the hole, so the scene follows the cursor.
    camera.orbit(-dx * DRAG_DEG_PER_PIXEL, -dy * DRAG_DEG_PER_PIXEL);
    onChange();
  });

  const endDrag = (e: PointerEvent) => {
    dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      camera.zoom(Math.exp(e.deltaY * ZOOM_PER_WHEEL_UNIT));
      onChange();
    },
    { passive: false },
  );

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      camera.reset();
      onChange();
    }
  });
}
