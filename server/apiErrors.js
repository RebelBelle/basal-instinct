// Only errors written for the user reach the browser. Anything else (file
// paths, parser and network internals) is logged and replaced.
export function publicError(message, details = {}, options) {
  return Object.assign(new Error(message, options), {
    expose: true,
    ...details,
  });
}

export function errorBody(error) {
  if (error.expose) return { error: error.message, field: error.field };
  console.error(error);
  return { error: 'Something went wrong, try again' };
}
