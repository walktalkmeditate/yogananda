/** What the drawing of the sky asks of the graphics card, and no more. */
export type Card = WebGL2RenderingContext;

export interface Program {
  program: WebGLProgram;
  at: Map<string, WebGLUniformLocation>;
}

export interface Shape {
  vao: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
  many: number;
  isIndexed: boolean;
}

export function programOf(gl: Card, vertex: string, fragment: string): Program {
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const why = gl.getAttachedShaders(program)!.map((shader) => gl.getShaderInfoLog(shader));
    throw new Error([gl.getProgramInfoLog(program), ...why].filter(Boolean).join("\n"));
  }
  const many = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  const names = Array.from({ length: many || 0 }, (_, i) => gl.getActiveUniform(program, i)!.name);
  return { program, at: new Map(names.map((name) => [name, gl.getUniformLocation(program, name)!])) };
}

/** Each attribute is its numbers, how many of them belong to one point, and whether they change all the time. */
export function shapeOf(gl: Card, attributes: [numbers: Float32Array<ArrayBuffer>, size: number, moves?: boolean][], index?: Uint32Array<ArrayBuffer>): Shape {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = attributes.map(([numbers, size, moves], i) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, numbers, moves ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    return buffer;
  });
  if (index) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    buffers.push(buffer);
  }
  gl.bindVertexArray(null);
  const [numbers, size] = attributes[0]!;
  return { vao, buffers, many: index?.length ?? numbers.length / size, isIndexed: index !== undefined };
}

export function move(gl: Card, { buffers }: Shape, nth: number, numbers: Float32Array<ArrayBuffer>): void {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[nth]!);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, numbers);
}

export function letGo(gl: Card, { vao, buffers }: Shape): void {
  gl.deleteVertexArray(vao);
  for (const buffer of buffers) gl.deleteBuffer(buffer);
}

const smoothly = (gl: Card): void => {
  for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, what, how);
};

/** A picture that was painted. */
export function textureOf(gl: Card, canvas: HTMLCanvasElement): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  smoothly(gl);
  return texture;
}
/** A square of single numbers, its lowest row first. */
export function numbersOf(gl: Card, side: number, numbers: Float32Array<ArrayBuffer>): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, side, side, 0, gl.RED, gl.FLOAT, numbers);
  smoothly(gl);
  return texture;
}

/** Somewhere to draw where light can be brighter than white. */
export class Sheet {
  readonly light: WebGLTexture;
  private readonly frame: WebGLFramebuffer;

  constructor(private readonly gl: Card) {
    this.light = gl.createTexture();
    this.frame = gl.createFramebuffer();
  }

  /** Not every graphics card can. */
  static isPossible(gl: Card): boolean {
    return Boolean(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"));
  }

  fit(wide: number, high: number): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.light);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, wide, high, 0, gl.RGBA, gl.HALF_FLOAT, null);
    smoothly(gl);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.light, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  begin(): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.frame);
  }
  end(): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
  }
}
