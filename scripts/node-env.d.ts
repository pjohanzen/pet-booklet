// The one Node global the tests and configs use; @types/node is not installed.
declare const process: { env: Record<string, string | undefined> };
