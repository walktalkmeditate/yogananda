/** A touch that begins and ends outside a sheet is a way to be done, and nothing under it is touched. */
export function closesFromOutside(sheet: HTMLDialogElement): void {
  const isOutside = ({ target, clientX: x, clientY: y }: MouseEvent) => {
    const { left, right, top, bottom } = sheet.getBoundingClientRect();
    return target === sheet && (x < left || x > right || y < top || y > bottom);
  };
  let began = false;
  sheet.addEventListener("pointerdown", (event) => (began = isOutside(event)));
  sheet.addEventListener("click", (event) => began && isOutside(event) && sheet.close());
}
