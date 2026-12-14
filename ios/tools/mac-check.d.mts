// mac-check.mjs 的型別宣告（給 tests/ios-shell.test.ts 用）
export interface Simulator { udid: string; name: string; state: string; os: string; [key: string]: unknown }
export interface SimulatorList { devices: Record<string, { udid: string; name: string; state: string; isAvailable?: boolean }[]> }
export interface Route { id: string; paths: string[]; h1: string }
export declare function pickSimulators(list: SimulatorList): { iphone: Simulator | null; ipad: Simulator | null };
export declare function judgeSelftest(raw: string, routes: Route[]): { ok: boolean; problems: string[]; voices: string[] };
