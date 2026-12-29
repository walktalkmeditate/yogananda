const WHOLE_VIEW = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }";
const LOOK_AGAIN_MS = 12;

interface Building {
  program: WebGLProgram;
  shaders: WebGLShader[];
}

/** Starts building a program. Its attributes are numbered in the order given. */
function start(gl: WebGLRenderingContext, fragment: string, vertex: string, attributes: string[]): Building {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const shaders = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)];
  const program = gl.createProgram()!;
  shaders.forEach((shader) => gl.attachShader(program, shader));
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  return { program, shaders };
}

/** Puts a program in use, or says what is wrong with it. */
function finish(gl: WebGLRenderingContext, { program, shaders }: Building): WebGLProgram {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const said = shaders.map((shader) => gl.getShaderInfoLog(shader)).filter(Boolean).join("\n");
    throw new Error(said || gl.getProgramInfoLog(program) || "The shader failed to build");
  }
  gl.useProgram(program);
  return program;
}

/** Builds a program and puts it in use. */
export function link(gl: WebGLRenderingContext, fragment: string, vertex = WHOLE_VIEW, attributes = ["at"]): WebGLProgram {
  return finish(gl, start(gl, fragment, vertex, attributes));
}

/** Builds a program without holding up the page, where the browser can, and puts it in use. */
export async function linkQuietly(gl: WebGLRenderingContext, fragment: string): Promise<WebGLProgram> {
  const quietly = gl.getExtension("KHR_parallel_shader_compile");
  const building = start(gl, fragment, WHOLE_VIEW, ["at"]);
  /* It says `null` if the graphics card was taken away meanwhile, and will never say anything else. */
  while (quietly && gl.getProgramParameter(building.program, quietly.COMPLETION_STATUS_KHR) === false) {
    await new Promise((again) => setTimeout(again, LOOK_AGAIN_MS));
  }
  return finish(gl, building);
}
