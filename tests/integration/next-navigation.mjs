export function redirect(url) { throw new Error("REDIRECT " + url); }
export function notFound() { throw new Error("NOT_FOUND"); }
