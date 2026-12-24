# routing-express error handling

Context for the error-handling work done in [error middleware fix].

## Resolved: centralised error handling (as of `@tosarus/routing-express@0.7.0`)

Every API error now flows through a **single** terminal Express handler,
`server/routing/middleware/HandleErrors.ts`, mounted last in `server/app.ts`.
It maps `httpCode`/`status`/`statusCode` → response code and emits a uniform
`{ message }` body, which the client (`baseClient.sendRequest`) reads to surface
a readable snackbar message. For 5xx errors the details are only logged; the body
is a generic `Internal Server Error`.

This is wired up by disabling the library's built-in handler in
`server/routing/makeRouter.ts`:

```ts
useRoutingControllers({
  controllers,
  defaultErrorHandler: false, // forward action errors to Express (next(err))
});
```

Both error paths converge on `handleErrors`:

1. **Controller-action errors** (a `@Get`/`@Post` handler throws/rejects) — the
   library's `handleError` now calls `options.next(error)`, forwarding to Express.
2. **Middleware-chain errors** (`CheckToken`, `ValidateWorkbook`, `express-jwt`) —
   already reach Express via `next(err)` the normal way.

Our `AppError extends HttpError` (`server/errors.ts`) carries `httpCode`, so both
paths yield the right 4xx status.

## Uploads (as of 0.8.0)

`makeRouter` passes `uploadLimits` (5 MB, one file) to the library's multer. Upload
errors reach `handleErrors` with a proper status: 413 for a file over the limit, 400
for a missing file, a wrong field name or a malformed form (all were 500 before).
`limitUploadSize` stays as an early `Content-Length` check.

## History: the limitation this replaced (≤ 0.6.4)

Before 0.7.0, `defaultErrorHandler: false` was unusable: the entire body of
`ExpressDriver.handleError` was wrapped in `if (this.isDefaultErrorHandlingEnabled)`,
so disabling it made the method a no-op — a throwing controller action neither
sent a response nor called `next(error)`, hanging the request. We therefore ran a
two-handler design (library handler for actions + `handleErrors` for the
middleware chain), with two slightly different JSON shapes.

The upstream fix we proposed shipped in 0.7.0:

```js
handleError(error, action, options) {
    if (!this.isDefaultErrorHandlingEnabled) {
        options.next(error); // let the app's Express error middleware handle it
        return;
    }
    // ...existing default handling...
}
```

With it in place we set `defaultErrorHandler: false` and collapsed the two-handler
split into the single `handleErrors` source of truth described above — no patching
of `node_modules` required.
