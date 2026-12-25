// The note of an account, which guest-radius keeps as it is given: the Discord user who asked for the
// password of the next device, and the channel they asked in.
export type WifiNote = { userId: string; channelId: string | undefined };

export const toNote = ({ userId, channelId }: { userId: string; channelId: string }) => `${userId}:${channelId}`;

// A note from before the channel was kept is the user ID alone.
export const fromNote = (note: string): WifiNote => {
  const separator = note.indexOf(":");
  return separator === -1
    ? { userId: note, channelId: undefined }
    : { userId: note.slice(0, separator), channelId: note.slice(separator + 1) };
};
