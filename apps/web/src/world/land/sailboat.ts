import { CylinderGeometry, Group, Mesh, PlaneGeometry } from "three";
import { stuff } from "../stuff.ts";
import { cloth, hull, planks } from "./boat.ts";

/** A small sailboat, a unit long. */
export function sailboat(): Group {
  const boat = new Group();
  boat.add(new Mesh(hull(1, 0.26, 0.11, 0.35), planks("vec3(0.6, 0.56, 0.5)")));
  const mast = new Mesh(new CylinderGeometry(0.006, 0.008, 1.25, 6).translate(0.05, 0.65, 0), planks());
  const sail = stuff({ bothSides: true, moves: "p.z += 0.09 * sin(3.14159 * uv.x) * (1.0 - uv.y); p.x *= 1.0 - uv.y;", surface: "albedo = vec3(0.82, 0.79, 0.72); glows = inSunlight(albedo, 0.35 * max(0.0, -dot(n, uSun)));" });
  const main = new Mesh(new PlaneGeometry(0.5, 1.08, 8, 12).translate(0.25, 0.54, 0), sail);
  main.scale.x = -1;
  main.position.set(0.035, 0.14, 0);
  const jib = new Mesh(new PlaneGeometry(0.36, 0.86, 8, 12).translate(0.18, 0.43, 0), cloth("vec3(0.8, 0.77, 0.7)"));
  jib.geometry = main.geometry.clone().scale(0.72, 0.8, 1);
  jib.material = sail;
  jib.position.set(0.075, 0.14, 0);
  boat.add(mast, main, jib);
  return boat;
}
