/**
 * validate({ body, query, params }) parses the given parts of the request with
 * Zod schemas and replaces them with the parsed (coerced, defaulted, trimmed)
 * values. A ZodError is forwarded to the central error handler (-> 400).
 */
const validate = (schemas) => (req, _res, next) => {
  try {
    for (const part of ['params', 'query', 'body']) {
      if (schemas[part]) {
        req[part] = schemas[part].parse(req[part] ?? {});
      }
    }
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = validate;
