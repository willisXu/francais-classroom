// store-shots.mjs 的型別宣告（給 tests/store-shots.test.ts 用）
export interface DevicePlan { dir: string; type: string; runtime: string; name: string; sizes: string[] }
export declare const SHOTS: string[];
export declare const SLOTS: { dir: string; re: RegExp; sizes: string[] }[];
export declare function planDevices(types: object, runtimes: object): DevicePlan[];
export declare function shotScript(shot: string, now?: number): string;
export declare function checkShot(raw: string, png: Buffer | null, sizes: string[]): string | null;
