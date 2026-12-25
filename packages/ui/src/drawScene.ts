import { fragmentShader, scenes, vertexShader } from "./scenes";

interface Program {
  use: WebGLProgram;
  size: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
}

interface Painter {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  programs: Map<string, Program>;
}

/** One for the whole window. Null before the first scene, and false when there cannot be one. */
let painter: Painter | false | null = null;

/** Fills the canvas with a moment of a scene. False when this computer cannot draw it well. */
export function drawScene(name: string, target: HTMLCanvasElement, seconds: number): boolean {
  if (painter === null || (painter && painter.gl.isContextLost())) {
    painter = createPainter() ?? false;
  }
  const context = target.getContext("2d", { alpha: false });
  if (!painter || !context) return false;
  const { canvas, gl, programs } = painter;
  const { width, height } = target;
  // It only grows. Changing its size for every box would be slow.
  if (canvas.width < width) canvas.width = width;
  if (canvas.height < height) canvas.height = height;

  let program = programs.get(name);
  if (!program) {
    const made = createProgram(gl, name);
    if (!made) return false;
    program = made;
    programs.set(name, program);
  }
  gl.useProgram(program.use);
  gl.viewport(0, 0, width, height);
  gl.uniform2f(program.size, width, height);
  gl.uniform1f(program.time, seconds);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  context.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
  return !gl.isContextLost();
}

function createPainter(): Painter | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    // Without a graphics card the processor would draw it, and then the words would wait.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  // One triangle that is larger than the screen.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return { canvas, gl, programs: new Map() };
}

function createProgram(gl: WebGL2RenderingContext, name: string): Program | null {
  const scene = scenes[name];
  const use = gl.createProgram();
  if (scene === undefined) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader(scene)],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(use, shader);
  }
  gl.bindAttribLocation(use, 0, "corner");
  gl.linkProgram(use);
  if (!gl.getProgramParameter(use, gl.LINK_STATUS)) {
    console.error(`Could not prepare the scene ${name}`, gl.getProgramInfoLog(use));
    return null;
  }
  return {
    use,
    size: gl.getUniformLocation(use, "size"),
    time: gl.getUniformLocation(use, "time"),
  };
}
