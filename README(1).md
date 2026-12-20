# Modo Volante

Modo Volante turns a phone into a steering wheel in the browser. The user picks **VOLANTE**, starts with the phone upright (portrait), and turns it sideways (landscape). The app picks up the physical turn from the motion sensors, sets the centre of the wheel on its own and opens a full-screen wheel with touch pedals. No start button is needed.

## How it works

1. **Device selection** (`/`): tapping VOLANTE asks for motion-sensor access (iPhone) and fullscreen (Android) in the same tap, because browsers only show those prompts after a tap.
2. **Portrait start** (`/volante`): if the phone is already sideways, the app first asks for portrait. It then shows "GIRA TU TELÉFONO A POSICIÓN HORIZONTAL PARA COMENZAR" with a live rotation gauge.
3. **Landscape detection**: the app reads gravity in the phone's own frame of reference (`deviceorientation`, with `devicemotion` as a fallback). Holding landscape for 350 ms starts the next step. This tracks how the phone is physically held, not how the browser has laid out the page, so it works with rotation lock on.
4. **Automatic calibration**: the centre is the average roll over a steady 650 ms window. If the phone never holds steady, the app falls back to the reading at 2.6 s.
5. **Full-screen wheel**: steering angle, a ±60/90/135° range, brake and throttle pedals, and a recalibrate button. The app pins the screen to landscape where the browser allows it and keeps the screen awake. If the layout stays portrait, the wheel view is rotated 90° so it still looks horizontal.

If the device can't report its orientation, or access is denied, the app shows instructions for turning the phone by hand and offers a drag-to-steer mode.

## Tech stack

- TanStack Start (React 19, TanStack Router), Vite 8
- Tailwind CSS 4 with shadcn/ui components, lucide icons
- Browser APIs: DeviceOrientation / DeviceMotion, Screen Orientation, Fullscreen, Wake Lock, Vibration
- Deployed on Netlify (static client + framework SSR function)

## Run locally

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Motion sensors only work in a secure context (HTTPS or localhost). To try it on a phone, open the deployed Netlify URL, or tunnel your dev server over HTTPS.

## Using the wheel input in a game

While driving, every animation frame sends a `volante:input` event on `window`:

```ts
window.addEventListener('volante:input', (e) => {
  const { steering, angle, throttle, brake } = (e as CustomEvent).detail
  // steering: -1 (left) … 1 (right), angle in degrees, throttle/brake 0 | 1
})
```
