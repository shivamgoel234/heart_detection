import { fail } from "../utils/response.js";

export function validate(schema, source = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return fail(req, res, 400, "VALIDATION_ERROR", "Request validation failed", result.error.issues.map(issue => ({
        field: issue.path.join("."),
        message: issue.message
      })));
    }
    req[source] = result.data;
    next();
  };
}
