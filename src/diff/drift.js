import { inferSchema } from './schema.js';

function compareSchemas(baseline, candidate, path = '$', findings = []) {
  if (!baseline || !candidate) return findings;

  if (baseline.type !== candidate.type) {
    // Widening integer -> number is non-breaking
    const isSafeWidening = baseline.type === 'integer' && candidate.type === 'number';
    findings.push({
      path,
      kind: 'type_change',
      severity: isSafeWidening ? 'warn' : 'breaking',
      baselineType: baseline.type,
      candidateType: candidate.type,
      message: `Field type changed from ${baseline.type} to ${candidate.type}`,
    });
    return findings;
  }

  if (baseline.type === 'object') {
    const baseProps = baseline.properties ?? {};
    const candProps = candidate.properties ?? {};

    for (const key of Object.keys(baseProps).sort()) {
      if (!Object.prototype.hasOwnProperty.call(candProps, key)) {
        findings.push({
          path: `${path}.${key}`,
          kind: 'field_removed',
          severity: 'breaking',
          message: `Required field "${key}" was removed`,
        });
      } else {
        compareSchemas(baseProps[key], candProps[key], `${path}.${key}`, findings);
      }
    }

    for (const key of Object.keys(candProps).sort()) {
      if (!Object.prototype.hasOwnProperty.call(baseProps, key)) {
        findings.push({
          path: `${path}.${key}`,
          kind: 'field_added',
          severity: 'info',
          message: `New field "${key}" (${candProps[key].type}) added`,
        });
      }
    }
  }

  if (baseline.type === 'array' && baseline.items && candidate.items) {
    if (baseline.items.type !== 'unknown' && candidate.items.type !== 'unknown') {
      compareSchemas(baseline.items, candidate.items, `${path}[]`, findings);
    }
  }

  return findings;
}

export function detectSchemaDrift(baselinePayload, candidatePayload) {
  const baselineSchema = inferSchema(baselinePayload);
  const candidateSchema = inferSchema(candidatePayload);
  const findings = compareSchemas(baselineSchema, candidateSchema);

  const breakingCount = findings.filter((f) => f.severity === 'breaking').length;
  const warnCount = findings.filter((f) => f.severity === 'warn').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;

  const status = breakingCount > 0 ? 'breaking' : warnCount > 0 ? 'warning' : infoCount > 0 ? 'additive' : 'clean';

  return {
    status,
    breaking: breakingCount > 0,
    summary: { breakingCount, warnCount, infoCount, totalFindings: findings.length },
    findings,
    baselineSchema,
    candidateSchema,
  };
}
