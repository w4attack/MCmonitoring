import net from "node:net";
import type { CheckResult } from "./types";
import { offlineResult } from "./types";

const DEFAULT_PROTOCOL_VERSION = 767;
export const MAX_STATUS_PACKET_BYTES = 64 * 1024;
const MAX_STATUS_RESPONSE_BYTES = MAX_STATUS_PACKET_BYTES + 5;

class IncompletePacketError extends Error {
  constructor() {
    super("INCOMPLETE");
    this.name = "IncompletePacketError";
  }
}

export function encodeVarInt(value: number): Buffer {
  let v = value >>> 0;
  const bytes: number[] = [];
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    bytes.push(byte);
  } while (v !== 0);
  return Buffer.from(bytes);
}

function readVarInt(buf: Buffer, offset: number, end = buf.length): { value: number; bytesRead: number } {
  let value = 0;
  let shift = 0;
  let bytesRead = 0;
  for (;;) {
    if (offset + bytesRead >= buf.length) throw new IncompletePacketError();
    if (offset + bytesRead >= end) throw new Error("VarInt crosses packet boundary");
    const byte = buf[offset + bytesRead];
    bytesRead += 1;
    value |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) break;
    shift += 7;
    if (bytesRead >= 5) throw new Error("VarInt is too big");
  }
  return { value: value >>> 0, bytesRead };
}

export function decodeVarInt(buf: Buffer, offset = 0): { value: number; bytesRead: number } {
  return readVarInt(buf, offset);
}

export function encodeString(value: string): Buffer {
  const data = Buffer.from(value, "utf8");
  return Buffer.concat([encodeVarInt(data.length), data]);
}

function readString(buf: Buffer, offset: number, end: number): { value: string; bytesRead: number } {
  const length = readVarInt(buf, offset, end);
  if (length.value > 32767 * 4) throw new Error("String is too big");
  const start = offset + length.bytesRead;
  const finish = start + length.value;
  if (finish > end) {
    if (finish > buf.length) throw new IncompletePacketError();
    throw new Error("String crosses packet boundary");
  }
  if (finish > buf.length) throw new IncompletePacketError();
  return { value: buf.subarray(start, finish).toString("utf8"), bytesRead: length.bytesRead + length.value };
}

export function buildHandshakePacket(
  host: string,
  port: number,
  protocolVersion = DEFAULT_PROTOCOL_VERSION,
): Buffer {
  const portBuf = Buffer.alloc(2);
  portBuf.writeUInt16BE(port, 0);
  const payload = Buffer.concat([
    encodeVarInt(0),
    encodeVarInt(protocolVersion),
    encodeString(host),
    portBuf,
    encodeVarInt(1),
  ]);
  return Buffer.concat([encodeVarInt(payload.length), payload]);
}

export function buildStatusRequestPacket(): Buffer {
  return Buffer.from([0x01, 0x00]);
}

export function buildStatusRequest(host: string, port: number, protocolVersion = DEFAULT_PROTOCOL_VERSION): Buffer {
  return Buffer.concat([buildHandshakePacket(host, port, protocolVersion), buildStatusRequestPacket()]);
}

export function decodeStatusResponse(buf: Buffer): { rawJson: string; packetLength: number } {
  const packetLength = readVarInt(buf, 0);
  if (packetLength.value > MAX_STATUS_PACKET_BYTES) throw new Error("Status packet is too big");
  const packetEnd = packetLength.bytesRead + packetLength.value;
  if (packetEnd > buf.length) throw new IncompletePacketError();

  let offset = packetLength.bytesRead;
  const packetId = readVarInt(buf, offset, packetEnd);
  offset += packetId.bytesRead;
  if (packetId.value !== 0) throw new Error(`Unexpected packet id: ${packetId.value}`);

  const jsonString = readString(buf, offset, packetEnd);
  return { rawJson: jsonString.value, packetLength: packetEnd };
}

function flattenComponent(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(flattenComponent).join("");
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const text = typeof record.text === "string" ? record.text : "";
    const extra = Array.isArray(record.extra) ? record.extra.map(flattenComponent).join("") : "";
    if (!text && record.extra === undefined && typeof record.motd === "string") {
      return record.motd;
    }
    return text + extra;
  }
  return "";
}

export function parseJavaMotd(description: unknown): string {
  return flattenComponent(description);
}

function asNonNegativeInt(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

export function parseJavaStatus(rawJson: string): {
  playersOnline: number;
  playersMax: number;
  version: string | null;
  motd: string;
} {
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid status response");
  const root = parsed as Record<string, unknown>;
  const players =
    root.players && typeof root.players === "object" ? (root.players as Record<string, unknown>) : {};
  const version = root.version && typeof root.version === "object" ? (root.version as Record<string, unknown>) : {};
  return {
    playersOnline: asNonNegativeInt(players.online),
    playersMax: asNonNegativeInt(players.max),
    version: typeof version.name === "string" ? version.name : null,
    motd: flattenComponent(root.description),
  };
}

export function pingJava(host: string, port: number, timeoutMs = 5000): Promise<CheckResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let settled = false;
    let buffer: Buffer = Buffer.alloc(0);

    const socket = net.createConnection({ host, port });

    function finish(result: CheckResult) {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      socket.destroy();
      resolve(result);
    }

    const deadline = setTimeout(() => finish(offlineResult(null)), timeoutMs);
    socket.setTimeout(timeoutMs);

    socket.on("connect", () => {
      socket.write(buildStatusRequest(host, port));
    });

    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length > MAX_STATUS_RESPONSE_BYTES) {
        finish(offlineResult(null));
        return;
      }
      try {
        const { rawJson } = decodeStatusResponse(buffer);
        const status = parseJavaStatus(rawJson);
        finish({
          online: true,
          playersOnline: status.playersOnline,
          playersMax: status.playersMax,
          latencyMs: Date.now() - startedAt,
          version: status.version,
          motd: status.motd,
        });
      } catch (error) {
        if (error instanceof IncompletePacketError) return;
        finish(offlineResult(null));
      }
    });

    socket.on("timeout", () => finish(offlineResult(null)));
    socket.on("error", () => finish(offlineResult(null)));
    socket.on("close", () => finish(offlineResult(null)));
  });
}
