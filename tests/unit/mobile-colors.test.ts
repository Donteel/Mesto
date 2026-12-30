import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { palettes } from "@/features/appearance/palettes";
import paletteColors from "../../mobile/src/colors.json";

const css = readFileSync("src/app/globals.css", "utf8");
const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function block(selector: string) {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("\n}", start));
}

test.each(palettes.map((palette) => palette.id))(
  "the app uses the site's shades of %s",
  (id) => {
    const blocks = {
      light: block(`[data-palette="${id}"]`),
      dark: block(`:root[data-theme="dark"] [data-palette="${id}"]`),
    };
    for (const theme of ["light", "dark"] as const)
      for (const [name, value] of Object.entries(paletteColors[id][theme]))
        expect(blocks[theme]).toContain(`--${kebab(name)}: ${value};`);
  },
);
