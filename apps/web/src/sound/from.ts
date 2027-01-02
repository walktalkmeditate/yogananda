import { phoneHere } from "../phone/phone.ts";

/** An app has the bells along. */
const ALONG = /^\/voice\/bell\b/;

/** Where the recordings are that the phone itself keeps. */
const own = new Map<string, string>();
export const isHeardAt = (address: string, at: string): void => void own.set(address, at);

/** Where a recording is heard from. */
export const heardAt = (address: string): string => own.get(address) ?? (ALONG.test(address) ? "" : (phoneHere()?.from ?? "")) + address;
