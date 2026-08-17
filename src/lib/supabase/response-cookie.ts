import { serialize, type SerializeOptions } from "cookie";

export type ResponseCookie = {
  name: string;
  value: string;
  options: SerializeOptions;
};

export function appendResponseCookie(headers: Headers, cookie: ResponseCookie) {
  headers.append("Set-Cookie", serialize(cookie.name, cookie.value, cookie.options));
}
