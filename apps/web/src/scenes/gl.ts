const WHOLE_VIEW = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }";

/** Builds a program and puts it in use. Its attributes are numbered in the order given. */
export function link(gl: WebGLRenderingContext, fragment: string, vertex = WHOLE_VIEW, attributes = ["at"]): WebGLProgram {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "The shader failed to compile");
    }
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(program) ?? "The shader failed to link");
  }
  gl.useProgram(program);
  return program;
}
