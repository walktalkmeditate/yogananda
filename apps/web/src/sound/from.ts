import { phoneHere } from "../phone/phone.ts";

/** An app has the bells along. */
const ALONG = /^\/voice\/bell\b/;

/** Where a recording is heard from. */
export const heardAt = (address: string): string => (ALONG.test(address) ? "" : (phoneHere()?.from ?? "")) + address;
