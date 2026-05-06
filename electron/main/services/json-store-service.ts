import { mkdir, readFile, writeFile } from "fs/promises";
import { dirname } from "path";

export const readJson = async <T>(filePath: string, fallback: T): Promise<T> => {
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
};

export const writeJson = async <T>(filePath: string, value: T): Promise<T> => {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(value, null, 2));
  return value;
};
