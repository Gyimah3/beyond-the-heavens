// Draws a still picture of every moving scene. Computers that cannot move it show this instead.
//
//     pnpm --filter @bth/desktop exec electron ../../scripts/backgrounds/scenes.mjs
//
// Run it again after changing packages/ui/src/scenes.ts, and copy the printed brightness to
// packages/core/src/theme.ts.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { fragmentShader, scenes, vertexShader } from "../../packages/ui/src/scenes.ts";

const folder = join(import.meta.dirname, "../../packages/ui/src/backgrounds");

/** Runs inside a page, because only pages can draw. */
async function draw(vertex, fragment) {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "corner");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("The scene has a mistake");
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(gl.getUniformLocation(program, "size"), canvas.width, canvas.height);
  const at = (seconds) => {
    gl.uniform1f(gl.getUniformLocation(program, "time"), seconds);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const small = new OffscreenCanvas(64, 36).getContext("2d", { willReadFrequently: true });
  small.imageSmoothingQuality = "high";
  const linear = (value) =>
    value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
  let darkest = 1;
  let brightest = 0;
  for (let moment = 0; moment < 40; moment += 1) {
    at(100 + moment * 23);
    small.drawImage(canvas, 0, 0, 64, 36);
    const { data } = small.getImageData(0, 0, 64, 36);
    const lights = [];
    for (let dot = 0; dot < data.length; dot += 4) {
      const [red, green, blue] = [data[dot], data[dot + 1], data[dot + 2]].map(linear);
      lights.push(0.2126 * red + 0.7152 * green + 0.0722 * blue);
    }
    lights.sort((a, b) => a - b);
    darkest = Math.min(darkest, lights[Math.floor(lights.length * 0.05)]);
    brightest = Math.max(brightest, lights[Math.floor(lights.length * 0.95)]);
  }
  // The same moment as STILL_MOMENT in Backdrop.tsx.
  at(104);
  return { darkest, brightest, picture: canvas.toDataURL("image/webp", 0.86).split(",")[1] };
}

// Not awaited at the top, because Electron is ready only after this file has finished loading.
async function run() {
  await app.whenReady();
  const window = new BrowserWindow({ show: false });
  await window.loadURL("data:text/html,");
  for (const [name, scene] of Object.entries(scenes)) {
    const values = [vertexShader, fragmentShader(scene)].map((value) => JSON.stringify(value));
    const drawn = await window.webContents.executeJavaScript(`(${draw})(${values.join()})`);
    const bytes = Buffer.from(drawn.picture, "base64");
    writeFileSync(join(folder, `${name}.webp`), bytes);
    const [dark, bright] = [drawn.darkest, drawn.brightest].map((light) => light.toFixed(3));
    console.log(`${name}: darkest ${dark}, brightest ${bright}, ${bytes.length / 1000} kB`);
  }
  app.exit();
}
run().catch((error) => {
  console.error(error);
  app.exit(1);
});
