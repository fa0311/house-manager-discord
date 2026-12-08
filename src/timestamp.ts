// The seconds Discord takes in <t:…> to show a moment in the reader's own time zone.
export const unix = (instant: Temporal.Instant) => Math.floor(instant.epochMilliseconds / 1000);
