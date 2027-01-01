varying float vHeat;

void main() {
  float far = length(gl_PointCoord - 0.5) * 2.0;
  float body = (1.0 - smoothstep(0.35, 1.0, far)) * vHeat;
  vec3 ember = mix(vec3(0.62, 0.2, 0.05), vec3(1.0, 0.66, 0.3), smoothstep(0.1, 0.75, vHeat));
  ember = mix(ember, vec3(1.0, 0.9, 0.7), smoothstep(0.75, 1.35, vHeat));
  /* Where many lie over one another they still are embers, and don't burn out to white. */
  gl_FragColor = vec4(ember * body, body) * 0.82;
}
