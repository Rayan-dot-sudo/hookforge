function typeOfValue(val) {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

export function diffPayloads(before, after, basePath = '$') {
  const changes = [];
  const typeA = typeOfValue(before);
  const typeB = typeOfValue(after);

  if (typeA !== typeB) {
    changes.push({
      path: basePath,
      kind: 'type_changed',
      beforeType: typeA,
      afterType: typeB,
      before,
      after,
    });
    return changes;
  }

  if (typeA === 'object') {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of [...keys].sort()) {
      const childPath = `${basePath}.${key}`;
      const hasA = Object.prototype.hasOwnProperty.call(before, key);
      const hasB = Object.prototype.hasOwnProperty.call(after, key);

      if (hasA && !hasB) {
        changes.push({ path: childPath, kind: 'removed', before: before[key] });
      } else if (!hasA && hasB) {
        changes.push({ path: childPath, kind: 'added', after: after[key] });
      } else {
        changes.push(...diffPayloads(before[key], after[key], childPath));
      }
    }
    return changes;
  }

  if (typeA === 'array') {
    const maxLen = Math.max(before.length, after.length);
    for (let i = 0; i < maxLen; i += 1) {
      const childPath = `${basePath}[${i}]`;
      if (i >= before.length) {
        changes.push({ path: childPath, kind: 'added', after: after[i] });
      } else if (i >= after.length) {
        changes.push({ path: childPath, kind: 'removed', before: before[i] });
      } else {
        changes.push(...diffPayloads(before[i], after[i], childPath));
      }
    }
    return changes;
  }

  if (!Object.is(before, after)) {
    changes.push({ path: basePath, kind: 'changed', before, after });
  }

  return changes;
}

export function summarizeDiff(changes) {
  const counts = { added: 0, removed: 0, changed: 0, type_changed: 0 };
  for (const c of changes) {
    counts[c.kind] = (counts[c.kind] ?? 0) + 1;
  }
  return {
    totalChanges: changes.length,
    ...counts,
    identical: changes.length === 0,
  };
}
