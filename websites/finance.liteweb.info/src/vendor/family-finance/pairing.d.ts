export declare const PAIRING_TTL_MS: number;
export type PairingPayload = {
    origin: string;
    code: string;
};
export declare function randomSecret(): string;
export declare function sha256Hex(value: string): Promise<string>;
export declare function encodePairingPayload(payload: PairingPayload): string;
export declare function decodePairingPayload(raw: string): PairingPayload | null;
