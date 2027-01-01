// Exact authored palette stops from the approved Ridgeline homepage study.
// Keep foreground order; theme adaptation selects/removes stops without recolouring.
const palettes = {
  boids: {
    "mono": {"name":"Monochrome","colors":[]},
    "cold-front": {"name":"Cold Front","colors":["#7BC8E7","#3190C8","#2484BF","#18456F","#0C1220"]},
    "hot-oil": {"name":"Hot Oil","colors":["#F8E94E","#EF2D68","#4440EC","#BA2654","#0E0719"]},
    "venom": {"name":"Venom","colors":["#E7F8DD","#5BEE79","#1BAB56","#0D6236","#010806"]},
    "gold-edge": {"name":"Gold Edge","colors":["#F0E8CE","#E95E14","#C7470E","#681D06","#050201"]},
    "rose-flare": {"name":"Rose Flare","colors":["#F7F2F2","#F6A2C2","#CD6FC7","#7846D2","#382DA8"]},
  },
  tiles: {
    "dusky-mauve": {"name":"Dusky Mauve","colors":["#3F3244","#60495A","#A9ACA9","#BFC3BA"],"backgroundColor":"#2F2235","density":50},
    "venom": {"name":"Venom","colors":["#010806","#0D6236","#1BAB56","#5BEE79","#E7F8DD"],"backgroundColor":"#010806","density":50},
    "riptide": {"name":"Riptide","colors":["#080D14","#1A5CAC","#2475C4","#3EA3E1","#D8F5F3"],"backgroundColor":"#080D14","density":50},
    "molten-edge": {"name":"Molten Edge","colors":["#05020D","#2E1E91","#9D2A69","#C32C53","#EBAE39"],"backgroundColor":"#05020D","density":50},
    "polar-glass": {"name":"Polar Glass","colors":["#172F4C","#0B6047","#A33EA2","#82B367","#A8F69B"],"backgroundColor":"#172F4C","density":50},
    "solar-flare": {"name":"Solar Flare","colors":["#181612","#A0491B","#E19528","#FECB4E","#FDD448"],"backgroundColor":"#181612","density":50},
    "mint-circuit": {"name":"Mint Circuit","colors":["#040E0D","#113A31","#669085","#ACF3DF","#E7FCF6"],"backgroundColor":"#040E0D","density":50},
    "coral-ink": {"name":"Coral Ink","colors":["#301429","#5D1C35","#A14245","#DB8A62","#F7EFE2"],"backgroundColor":"#301429","density":50},
    "berry-prism": {"name":"Berry Prism","colors":["#28112D","#812C53","#D75674","#F1A790","#FBE2D2"],"backgroundColor":"#28112D","density":50},
    "graphite-wave": {"name":"Graphite Wave","colors":["#0B0C09","#4F504B","#989994","#D4D5D0","#F6F7F2"],"backgroundColor":"#0B0C09","density":50},
  },
};

// Flow Fields uses the same approved Ridgeline palette stops.
palettes.flow = palettes.boids;

const rotations = {
  "dark": {
    "boids": [
      "mono",
      "cold-front",
      "hot-oil",
      "venom",
      "gold-edge"
    ],
    "tiles": [
      "riptide",
      "molten-edge",
      "venom",
      "solar-flare",
      "polar-glass",
      "graphite-wave",
      "coral-ink"
    ],
    "flow": ["mono", "cold-front", "venom", "gold-edge"]
  },
  "light": {
    "boids": [
      "mono",
      "venom",
      "rose-flare",
      "gold-edge"
    ],
    "tiles": [
      "riptide",
      "solar-flare",
      "coral-ink",
      "berry-prism",
      "mint-circuit",
      "graphite-wave",
      "dusky-mauve"
    ],
    "flow": ["mono", "venom", "rose-flare", "gold-edge"]
  }
};

export const SHOWCASE_DURATION = 60000;
export const engines = ["tiles", "boids", "flow"];
export const projects = {
  boids: { name: "Colourful Boids", url: "https://mattpeake.com/colourfulboids", page: "boids.html" },
  tiles: { name: "Waving Tiles", url: "https://mattpeake.com/wavingtiles/", page: "tiles.html" },
  flow: { name: "Flow Fields", url: "https://mattpeake.com/flowfields/", page: "flow.html" }
};

export function paletteIds(engine, dark) {
  return rotations[dark ? "dark" : "light"][engine].slice();
}

export function nextPalette(engine, dark, previous, random = Math.random) {
  const ids = paletteIds(engine, dark);
  const choices = ids.length > 1 ? ids.filter(id => id !== previous) : ids;
  return choices[Math.floor(random() * choices.length)];
}

// WCAG relative luminance, used solely to rank unmodified authored swatches.
function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map((part) => {
    const channel = parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function ascendingColours(colors) {
  return [...new Set(colors)].sort((a, b) => luminance(a) - luminance(b));
}

function contrast(a, b) {
  const lightA = luminance(a);
  const lightB = luminance(b);
  return (Math.max(lightA, lightB) + 0.05) / (Math.min(lightA, lightB) + 0.05);
}

export function paletteConfig(engine, id, dark) {
  if (!paletteIds(engine, dark).includes(id)) id = paletteIds(engine, dark)[0];
  const palette = palettes[engine][id];

  if (engine === "tiles") {
    const sorted = ascendingColours([...palette.colors, palette.backgroundColor]);
    // Light Option B: omit the darkest authored stop, then use the next-darkest
    // as the backdrop while preserving the order of the remaining native stops.
    return {
      id, name: palette.name, density: palette.density,
      background: dark ? palette.backgroundColor : sorted[1],
      colors: dark ? palette.colors.slice() : palette.colors.filter(color => color !== sorted[0]),
    };
  }

  if (id === "mono") {
    return {
      id, name: palette.name,
      background: dark ? "#080808" : "#ECECEC",
      colors: [dark ? "#FAFAFA" : "#111111"],
    };
  }

  const sorted = ascendingColours(palette.colors);
  const background = sorted[dark ? 0 : 1];
  const colors = palette.colors.filter(color => color !== sorted[0] && (dark || color !== background));

  if (dark && engine === "boids") {
    // Approved dark weighting retains every trail stop and favours readable
    // colours, while the darkest swatch supplies the background.
    const weighted = colors.slice();
    for (let pass = 0; pass < 3; pass++) {
      for (const color of colors) {
        if (contrast(color, background) >= (pass ? 3 : 2)) weighted.push(color);
      }
    }
    return { id, name: palette.name, background, colors: weighted };
  }
  return { id, name: palette.name, background, colors };
}

export function tilesDensity(density, width, height) {
  // The native renderer floors height / density to a whole CSS-pixel tile.
  // Bound that actual integer grid rather than its continuous approximation.
  const minimumTileSize = Math.max(7, Math.ceil(Math.sqrt(width * height / 12000)));
  const cap = Math.floor(height / minimumTileSize);
  return Math.max(1, Math.min(120, Math.ceil(density * 1.5), cap));
}

export function sameStops(a, b) {
  return a.length === b.length && a.every((color, index) => color === b[index]);
}
