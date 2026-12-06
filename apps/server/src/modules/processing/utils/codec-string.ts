/** Build RFC 6381 identifiers from the actual decoder configuration, not sample profiles. */
export function codecString(
  codec: string | undefined,
  extradata: string | undefined,
  profile?: string,
  tag?: string,
) {
  const hex = (extradata ?? "")
    .split("\n")
    .map(
      (line) =>
        line
          .split(":")[1]
          ?.trim()
          .split(/\s{2,}/)[0]
          ?.replace(/\s/g, "") ?? "",
    )
    .join("");
  const bytes = Buffer.from(hex, "hex");
  if (codec === "h264" && bytes[0] === 1 && bytes.length >= 4)
    return `${tag === "avc3" ? "avc3" : "avc1"}.${bytes.subarray(1, 4).toString("hex")}`;
  if (codec === "hevc" && bytes[0] === 1 && bytes.length >= 13) {
    const flags = bytes[1]!;
    const space = ["", "A", "B", "C"][flags >> 6];
    let compatibility = bytes.readUInt32BE(2);
    let reversed = 0;
    for (let bit = 0; bit < 32; bit++) {
      reversed = (reversed << 1) | (compatibility & 1);
      compatibility >>>= 1;
    }
    const constraints = Array.from(bytes.subarray(6, 12));
    while (constraints.at(-1) === 0) constraints.pop();
    return `${tag === "hev1" ? "hev1" : "hvc1"}.${space}${flags & 31}.${(reversed >>> 0).toString(16)}.${flags & 32 ? "H" : "L"}${bytes[12]}${constraints.map((value) => `.${value.toString(16).padStart(2, "0")}`).join("")}`;
  }
  if (codec === "av1" && bytes[0] === 0x81 && bytes.length >= 4) {
    const info = bytes[1]!;
    const flags = bytes[2]!;
    const depth = flags & 64 ? (flags & 32 ? 12 : 10) : 8;
    return `av01.${info >> 5}.${(info & 31).toString().padStart(2, "0")}${flags & 128 ? "H" : "M"}.${depth.toString().padStart(2, "0")}`;
  }
  if (codec === "vp8") return "vp8";
  if (codec === "vp9" && profile === "Profile 0") return "vp9";
  if (codec === "aac")
    return profile === "LC"
      ? "mp4a.40.2"
      : profile === "HE-AAC"
        ? "mp4a.40.5"
        : profile === "HE-AACv2"
          ? "mp4a.40.29"
          : null;
  return (
    (
      {
        opus: "opus",
        vorbis: "vorbis",
        mp3: "mp3",
        ac3: "ac-3",
        eac3: "ec-3",
        flac: "flac",
      } as Record<string, string>
    )[codec ?? ""] ?? null
  );
}
