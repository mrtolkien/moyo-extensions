// The keys of the Google Cloud project that this extension signs in with: an OAuth client "for TVs and limited input devices"
// (https://developers.google.com/identity/protocols/oauth2/limited-input-device). Google says that such a client's secret is
// no secret: it ships in every copy of an app, so this published extension carries both keys. They name the app to Google; the
// access to a person's YouTube comes only from the code that they enter at google.com/device.
export const CLIENT = { id: "818900435792-kqr4kqn38ajhdgi2f5d4vksknsgiq9ts.apps.googleusercontent.com", secret: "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" };
