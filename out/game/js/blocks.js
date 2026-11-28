/* Gravitopia block palette. Names, colours and tile indices are original to this game. */
(function () {
  const GV = (window.GV = window.GV || {});

  // tiles refer to indices in the generated texture atlas (see textures.js)
  const defs = {
    skygrass:    { name: 'Skygrass',    top: 0,  side: 1,  bottom: 2,  colour: '#a9e59b', swatch: 0,  material: 'soil' },
    cloudstone:  { name: 'Cloudstone',  top: 3,  side: 3,  bottom: 3,  colour: '#e8e3f4', swatch: 3,  material: 'stone' },
    deeprock:    { name: 'Deeprock',    top: 4,  side: 4,  bottom: 4,  colour: '#8e86a9', swatch: 4,  material: 'stone' },
    skywood:     { name: 'Skywood',     top: 7,  side: 6,  bottom: 7,  colour: '#c69a70', swatch: 6,  material: 'wood' },
    leafpuff:    { name: 'Leafpuff',    top: 8,  side: 8,  bottom: 8,  colour: '#8fdcc4', swatch: 8,  material: 'wood' },
    blossomleaf: { name: 'Blossomleaf', top: 9,  side: 9,  bottom: 9,  colour: '#f4b4d4', swatch: 9,  material: 'wood' },
    amberstone:  { name: 'Amberstone',  top: 10, side: 10, bottom: 10, colour: '#efc16b', swatch: 10, material: 'stone' },
    mistglass:   { name: 'Mistglass',   top: 11, side: 11, bottom: 11, colour: '#c9e6f4', swatch: 11, material: 'stone' },
    sunstone:    { name: 'Sunstone',    top: 12, side: 12, bottom: 12, colour: '#ffd39c', swatch: 12, material: 'stone' },
    glowshard:   { name: 'Glowshard',   top: 5,  side: 5,  bottom: 5,  colour: '#6ff0dc', swatch: 5,  material: 'crystal', glow: true, unplaceable: true }
  };

  // The nine blocks a player can place, in hotbar order.
  const hotbar = [
    'skygrass', 'cloudstone', 'deeprock', 'skywood', 'leafpuff',
    'blossomleaf', 'amberstone', 'mistglass', 'sunstone'
  ];

  function faceTile(id, face) {
    const d = defs[id];
    if (!d) return 3;
    if (face === 'top') return d.top;
    if (face === 'bottom') return d.bottom;
    return d.side;
  }

  GV.BLOCKS = defs;
  GV.HOTBAR = hotbar;
  GV.faceTile = faceTile;
  GV.isSolid = function (id) { return !!id && id !== 'air'; };
})();
