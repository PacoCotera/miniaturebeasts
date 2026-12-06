// The module hook of row 26 (registered by tools/check-assets-reads.mjs): a loader of src/store/ that imports './pack.mjs' gets the
// counting reader (tools/pack-reads.mjs) instead; every other import is left as it is.
let counting = '';

export function initialize(data) {
  counting = data.counting;
}

export function resolve(specifier, context, next) {
  const from_a_loader = specifier === './pack.mjs' && /\/src\/store\/[^/]+\.mjs$/.test(context.parentURL ?? '');
  return from_a_loader ? { url: counting, shortCircuit: true } : next(specifier, context);
}
