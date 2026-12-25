// The events of a text/event-stream as its text arrives, in whatever pieces. Comments, which a server sends
// to keep the connection open, are no events.
export async function* toServerSentEvents(chunks: AsyncIterable<string>) {
  let rest = "";
  for await (const chunk of chunks) {
    const blocks = `${rest}${chunk}`.split("\n\n");
    rest = blocks.pop() ?? "";
    for (const block of blocks) {
      const fields = block
        .split("\n")
        .filter((line) => !line.startsWith(":"))
        .map((line) => {
          const colon = line.indexOf(":");
          return colon === -1
            ? { name: line, value: "" }
            : { name: line.slice(0, colon), value: line.slice(colon + 1).replace(/^ /, "") };
        });
      const data = fields.filter(({ name }) => name === "data").map(({ value }) => value);
      if (data.length > 0) {
        yield { id: fields.find(({ name }) => name === "id")?.value, data: data.join("\n") };
      }
    }
  }
}
