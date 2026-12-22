function inferNode(value) {
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) {
    if (value.length === 0) return { type: 'array', items: { type: 'unknown' } };
    const itemSchemas = value.map(inferNode);
    const types = [...new Set(itemSchemas.map((s) => s.type))];
    if (types.length === 1 && types[0] === 'object') {
      return { type: 'array', items: mergeObjectSchemas(itemSchemas) };
    }
    if (types.length === 1) {
      return { type: 'array', items: itemSchemas[0] };
    }
    return { type: 'array', items: { type: types.sort().join('|') } };
  }
  if (typeof value === 'object') {
    const properties = {};
    for (const key of Object.keys(value).sort()) {
      properties[key] = inferNode(value[key]);
    }
    return { type: 'object', properties, required: Object.keys(properties) };
  }
  if (typeof value === 'number') {
    return { type: Number.isInteger(value) ? 'integer' : 'number' };
  }
  return { type: typeof value };
}

function mergeObjectSchemas(schemas) {
  const allKeys = new Set();
  for (const s of schemas) {
    for (const k of Object.keys(s.properties ?? {})) allKeys.add(k);
  }
  const properties = {};
  const required = [];
  for (const key of [...allKeys].sort()) {
    const present = schemas.filter((s) => Object.prototype.hasOwnProperty.call(s.properties ?? {}, key));
    if (present.length === schemas.length) required.push(key);
    const types = [...new Set(present.map((s) => s.properties[key].type))];
    properties[key] =
      types.length === 1 ? present[0].properties[key] : { type: types.sort().join('|') };
  }
  return { type: 'object', properties, required };
}

export function inferSchema(payload) {
  return inferNode(payload);
}
