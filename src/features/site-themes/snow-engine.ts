import type { SiteThemeSettings } from "./settings";

export type SnowSettings = Pick<
  SiteThemeSettings,
  "amount" | "speed" | "size" | "opacity" | "glow"
>;

const MAX_FLAKES = 130;
const MAX_RATIO = 2;
/** 120 Hz screens draw every second frame. */
const FRAME_MS = 14;
const SPRITE = 64;

/** Flakes for a screen: by area, a little denser on phones, never too many. */
export function flakeCount(width: number, height: number, amount: number) {
  const area = (width * height) / (1440 * 900);
  const density = width < 768 ? 1.7 : 1;
  return Math.min(MAX_FLAKES, Math.round(area * density * (6 + amount * 1.05)));
}

type Flake = {
  // Shares of the area, so a resize moves nothing out of sight.
  x: number;
  y: number;
  /** 0 far (small, slow, faint) … 1 near. */
  depth: number;
  phase: number;
  sway: number;
  sprite: number;
};

const flake = (): Flake => ({
  x: Math.random(),
  y: Math.random(),
  depth: Math.random() ** 1.6,
  phase: Math.random() * Math.PI * 2,
  sway: 0.5 + Math.random(),
  sprite: Math.floor(Math.random() * 3),
});

/** A soft white dot. On light pages an icy rim keeps it visible. */
function drawSprite(blur: number, dark: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const half = SPRITE / 2;
  const core = (dark ? 0.5 : 0.62) * (1 - blur);
  const gradient = context.createRadialGradient(
    half,
    half,
    0,
    half,
    half,
    half,
  );
  gradient.addColorStop(0, "rgb(255 255 255 / 1)");
  gradient.addColorStop(core * 0.8, "rgb(255 255 255 / 0.95)");
  if (dark) {
    gradient.addColorStop(core + 0.12, "rgb(226 240 255 / 0.32)");
    gradient.addColorStop(1, "rgb(200 226 255 / 0)");
  } else {
    gradient.addColorStop(core + 0.08, "rgb(122 160 204 / 0.3)");
    gradient.addColorStop(core + 0.22, "rgb(122 160 204 / 0.16)");
    gradient.addColorStop(1, "rgb(122 160 204 / 0)");
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, SPRITE, SPRITE);
  return canvas;
}

/**
 * Falling snow on a canvas that fills its box. `still` draws one picture and
 * never moves. Returns the switch-off.
 */
export function startSnow(
  canvas: HTMLCanvasElement,
  settings: SnowSettings,
  { isDark, still = false }: { isDark: () => boolean; still?: boolean },
) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  let width = 0;
  let height = 0;
  let ratio = 1;
  let flakes: Flake[] = [];
  let dark = isDark();
  let sprites: HTMLCanvasElement[] = [];
  let frame = 0;
  let last = 0;

  const paintSprites = () => {
    const glow = settings.glow / 100;
    sprites = [0.1, 0.35, 0.6].map((base) =>
      drawSprite(Math.min(0.85, base * (0.4 + glow * 1.2)), dark),
    );
  };
  const draw = () => {
    if (dark !== isDark()) {
      dark = !dark;
      paintSprites();
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const scale = 0.5 + settings.size / 60;
    const halo = 1.7 + settings.glow / 70;
    for (const item of flakes) {
      const radius = (0.9 + item.depth * 2.1) * scale * halo;
      const x = item.x * width + Math.sin(item.phase) * 14 * item.sway;
      const y = item.y * (height + radius * 2) - radius;
      context.globalAlpha =
        (settings.opacity / 100) * (0.45 + 0.55 * item.depth);
      context.drawImage(
        sprites[item.sprite],
        x - radius,
        y - radius,
        radius * 2,
        radius * 2,
      );
    }
  };
  const step = (time: number) => {
    frame = requestAnimationFrame(step);
    if (time - last < FRAME_MS) return;
    // A pause (busy page, another window) must not make the snow jump.
    const seconds = Math.min(time - last, 60) / 1000;
    last = time;
    const speed = 12 + settings.speed * 0.9;
    for (const item of flakes) {
      item.phase += seconds * 0.7 * item.sway;
      item.y += (seconds * speed * (0.45 + item.depth * 0.8)) / height;
      if (item.y > 1) {
        item.y -= 1;
        item.x = Math.random();
      }
    }
    draw();
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const play = () => {
    if (still || frame || document.hidden || !width || !height) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return stop();
    ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const count = flakeCount(width, height, settings.amount);
    flakes = flakes.slice(0, count);
    while (flakes.length < count) flakes.push(flake());
    draw();
    play();
  };
  const visibility = () => (document.hidden ? stop() : play());

  paintSprites();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    stop();
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    flakes = [];
    // Frees the picture memory at once (iOS keeps detached canvases a while).
    canvas.width = canvas.height = 0;
    for (const sprite of sprites) sprite.width = sprite.height = 0;
  };
}
