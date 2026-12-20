/**
 * A minimal SMTP sink for end-to-end tests: playwright.config.ts points the
 * test server's SMTP settings at 127.0.0.1:2526, so no email leaves this
 * machine. Used by contact.spec.ts and website-audit.spec.ts.
 */
import { createServer, type Server } from "node:net";

export const SINK_PORT = 2526; // keep in step with playwright.config.ts

export interface Mail {
  authUser: string | null;
  envelopeFrom: string;
  envelopeTo: string[];
  raw: string;
}

/** A minimal SMTP server that accepts every message (AUTH PLAIN/LOGIN, no TLS) and keeps it. */
export function startSink(mails: Mail[]): Promise<Server> {
  const server = createServer((socket) => {
    let buffer = "";
    let mode: "cmd" | "data" | "plain" | "login-user" | "login-pass" = "cmd";
    let authUser: string | null = null;
    let envelopeFrom = "";
    let envelopeTo: string[] = [];
    let data: string[] = [];
    const reply = (line: string) => socket.write(`${line}\r\n`);
    const plainUser = (b64: string) => Buffer.from(b64, "base64").toString("utf8").split("\u0000")[1] ?? null;

    reply("220 sink.test ESMTP");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      let at: number;
      while ((at = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        if (mode === "data") {
          if (line === ".") {
            mails.push({ authUser, envelopeFrom, envelopeTo, raw: data.join("\r\n") });
            data = [];
            envelopeTo = [];
            mode = "cmd";
            reply("250 2.0.0 Queued");
          } else data.push(line.startsWith("..") ? line.slice(1) : line);
          continue;
        }
        if (mode === "plain") {
          authUser = plainUser(line);
          mode = "cmd";
          reply("235 2.7.0 Authenticated");
          continue;
        }
        if (mode === "login-user") {
          authUser = Buffer.from(line, "base64").toString("utf8");
          mode = "login-pass";
          reply("334 UGFzc3dvcmQ6");
          continue;
        }
        if (mode === "login-pass") {
          mode = "cmd";
          reply("235 2.7.0 Authenticated");
          continue;
        }
        const [verb, ...args] = line.split(" ");
        switch (verb.toUpperCase()) {
          case "EHLO":
            socket.write("250-sink.test\r\n250-AUTH PLAIN LOGIN\r\n250-8BITMIME\r\n250-SMTPUTF8\r\n250 SIZE 10485760\r\n");
            break;
          case "HELO":
            reply("250 sink.test");
            break;
          case "AUTH":
            if (args[0]?.toUpperCase() === "PLAIN") {
              if (args[1]) {
                authUser = plainUser(args[1]);
                reply("235 2.7.0 Authenticated");
              } else {
                mode = "plain";
                reply("334 ");
              }
            } else {
              mode = "login-user";
              reply("334 VXNlcm5hbWU6");
            }
            break;
          case "MAIL":
            envelopeFrom = /<([^>]*)>/.exec(line)?.[1] ?? "";
            reply("250 2.1.0 OK");
            break;
          case "RCPT":
            envelopeTo.push(/<([^>]*)>/.exec(line)?.[1] ?? "");
            reply("250 2.1.5 OK");
            break;
          case "DATA":
            mode = "data";
            reply("354 End data with <CR><LF>.<CR><LF>");
            break;
          case "QUIT":
            reply("221 2.0.0 Bye");
            socket.end();
            break;
          default:
            reply("250 OK");
        }
      }
    });
    socket.on("error", () => {});
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(SINK_PORT, "127.0.0.1", () => resolve(server));
  });
}

/** Header block of a message (or MIME part), unfolded. */
export function headerBlock(raw: string): string {
  const end = raw.indexOf("\r\n\r\n");
  return (end < 0 ? raw : raw.slice(0, end)).replace(/\r\n[ \t]+/g, " ");
}

/** RFC 2047 encoded words (=?UTF-8?Q?...?= and =?UTF-8?B?...?=) decoded. */
function decodeWords(value: string): string {
  return value.replace(/\?=\s+=\?/g, "?==?").replace(/(=\?[^?]+\?[QqBb]\?[^?]*\?=)+/g, (run) => {
    const bytes: number[] = [];
    for (const [, , enc, text] of run.matchAll(/=\?([^?]+)\?([QqBb])\?([^?]*)\?=/g)) {
      if (enc.toUpperCase() === "B") bytes.push(...Buffer.from(text, "base64"));
      else
        bytes.push(
          ...Buffer.from(
            text.replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))),
            "latin1",
          ),
        );
    }
    return Buffer.from(bytes).toString("utf8");
  });
}

export function header(raw: string, name: string): string | null {
  const line = headerBlock(raw)
    .split("\r\n")
    .find((l) => l.toLowerCase().startsWith(`${name.toLowerCase()}:`));
  return line ? decodeWords(line.slice(name.length + 1).trim()) : null;
}

/** The text/plain and text/html parts, decoded. */
export function parts(raw: string): { type: string; text: string }[] {
  const type = header(raw, "Content-Type") ?? "text/plain";
  const body = raw.slice(raw.indexOf("\r\n\r\n") + 4);
  const boundary = /boundary="?([^";]+)"?/i.exec(type)?.[1];
  if (/^multipart\//i.test(type) && boundary) {
    return body
      .split(`--${boundary}`)
      .slice(1)
      .filter((p) => !p.startsWith("--"))
      .flatMap((p) => parts(p.replace(/^\r\n/, "")));
  }
  const cte = (header(raw, "Content-Transfer-Encoding") ?? "7bit").toLowerCase();
  let bytes: Buffer;
  if (cte === "base64") bytes = Buffer.from(body.replace(/\s+/g, ""), "base64");
  else if (cte === "quoted-printable")
    bytes = Buffer.from(
      body.replace(/=\r\n/g, "").replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))),
      "latin1",
    );
  else bytes = Buffer.from(body, "latin1");
  return [{ type: type.split(";")[0].trim().toLowerCase(), text: bytes.toString("utf8") }];
}
