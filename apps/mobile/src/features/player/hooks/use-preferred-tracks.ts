import { useEffect, useRef } from "react";
import type { Preferences } from "@/features/settings/types/preferences";
import type { PlayerSession, PlayerState } from "../services/player-session";

function languageMatches(language: string, preferred: string) {
  const value = language.toLowerCase().split(/[-_]/)[0];
  const aliases: Record<string, string[]> = {
    es: ["es", "spa"],
    en: ["en", "eng"],
    pt: ["pt", "por"],
  };
  return aliases[preferred]?.includes(value ?? "") ?? false;
}

export function usePreferredTracks(
  session: PlayerSession | undefined,
  state: PlayerState,
  preferences: Preferences | undefined,
) {
  const applied = useRef<{
    session: PlayerSession | undefined;
    source: string | undefined;
    audio: boolean;
    subtitles: boolean;
  }>({ session: undefined, source: undefined, audio: false, subtitles: false });
  const source = state.active?.target.id;
  useEffect(() => {
    if (applied.current.session !== session || applied.current.source !== source)
      applied.current = { session, source, audio: false, subtitles: false };
    if (!session || !state.ready || state.busy || !preferences) return;
    if (!applied.current.audio && state.audio.length) {
      applied.current.audio = true;
      const audio = state.audio.find((track) => languageMatches(track.language, preferences.audio));
      if (audio) session.selectAudio(audio);
    }
    if (!applied.current.subtitles && (preferences.subtitles === "off" || state.subtitles.length)) {
      applied.current.subtitles = true;
      const subtitle =
        preferences.subtitles === "off"
          ? null
          : state.subtitles.find((track) => languageMatches(track.language, preferences.subtitles));
      if (subtitle !== undefined) session.selectSubtitle(subtitle);
    }
  }, [session, source, state.ready, state.busy, state.audio, state.subtitles, preferences]);
}
