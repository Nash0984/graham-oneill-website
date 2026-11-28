export function sameCode(left, right) {
  return typeof left === 'string' && typeof right === 'string'
    && left.toUpperCase() === right.toUpperCase();
}

export function includesCode(codes, code) {
  return Array.isArray(codes) && codes.some((candidate) => sameCode(candidate, code));
}
