export async function readJsonBody(request, maxBytes = 100000) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Empty body');
  const chunks = []; let length = 0;
  while (true) {
    const {value,done} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      throw Object.assign(new Error('Request too large'),{status:413});
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);let offset = 0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  return JSON.parse(new TextDecoder().decode(bytes));
}
