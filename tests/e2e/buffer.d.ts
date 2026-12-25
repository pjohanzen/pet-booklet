// @types/node is not installed. These are the two Buffer calls the tests make.
declare const Buffer: {
  from(data: string, encoding: 'base64'): Uint8Array & { toString(encoding?: string): string };
  concat(chunks: unknown[]): { toString(encoding: 'utf8'): string };
};
