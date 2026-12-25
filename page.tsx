 "use client";

import { useEffect, useMemo, useState } from "react";

type Track = { id: string; name: string; artist: string; source: string; image?: string; uri?: string };

const demoTracks: Track[] = [
  { id: "d1", name: "Change (In the House of Flies)", artist: "Deftones", source: "DEMO" },
  { id: "d2", name: "The Night We Met", artist: "Lord Huron", source: "DEMO" },
  { id: "d3", name: "No Surprises", artist: "Radiohead", source: "DEMO" },
];

declare global {
  interface Window {
    MusicKit?: any;
    google?: any;
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: any;
  }
}

export default function Home() {
  const [provider, setProvider] = useState("DEMO");
  const [tracks, setTracks] = useState<Track[]>(demoTracks);
  const [current, setCurrent] = useState<Track>(demoTracks[0]);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(37);
  const [status, setStatus] = useState("LOCAL PREVIEW");
  const [spotifyToken, setSpotifyToken] = useState("");
  const [appleMusic, setAppleMusic] = useState<any>(null);
  const [ytToken, setYtToken] = useState("");
  const [ytVideo, setYtVideo] = useState("");
  const [ytQuery, setYtQuery] = useState("");

  const lyrics = useMemo(() => [
    "there is a place",
    "where the silence stays",
    "and all the noise",
    "slowly fades away"
  ], []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setProgress(p => playing ? (p >= 100 ? 0 : p + 0.12) : p);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing]);

  // Spotify OAuth 2.0 Authorization Code with PKCE (no client secret in browser).
  async function connectSpotify() {
    const clientId = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID;
    if (!clientId) return setStatus("Add NEXT_PUBLIC_SPOTIFY_CLIENT_ID to .env.local");
    const verifier = [...crypto.getRandomValues(new Uint8Array(64))]
      .map(x => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~"[x % 66]).join("");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    sessionStorage.setItem("spotify_verifier", verifier);
    const redirect = `${window.location.origin}/`;
    const params = new URLSearchParams({
      response_type: "code", client_id: clientId, redirect_uri: redirect,
      code_challenge_method: "S256", code_challenge: challenge,
      scope: "user-read-private user-read-email playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state"
    });
    window.location.href = `https://accounts.spotify.com/authorize?${params}`;
  }

  async function loadSpotifyPlaylists(token: string) {
    const res = await fetch("https://api.spotify.com/v1/me/playlists?limit=50", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error("Spotify playlist request failed. Check your permissions.");
    const data = await res.json();
    const list: Track[] = (data.items || []).map((p: any) => ({
      id: p.id, name: p.name, artist: `${p.tracks?.total ?? 0} tracks`,
      source: "SPOTIFY", image: p.images?.[0]?.url, uri: p.uri
    }));
    setTracks(list.length ? list : demoTracks);
    setStatus(`SPOTIFY CONNECTED · ${list.length} PLAYLISTS`);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (!code || !process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID) return;
    const verifier = sessionStorage.getItem("spotify_verifier");
    if (!verifier) return setStatus("Spotify sign-in state expired. Please connect again.");
    const redirect = `${window.location.origin}/`;
    fetch("https://accounts.spotify.com/api/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID, grant_type: "authorization_code",
        code, redirect_uri: redirect, code_verifier: verifier
      })
    }).then(r => r.json()).then(async data => {
      if (!data.access_token) throw new Error("Spotify authorization failed.");
      setSpotifyToken(data.access_token); setProvider("SPOTIFY");
      await loadSpotifyPlaylists(data.access_token);
      window.history.replaceState({}, "", "/");
    }).catch(e => setStatus(e.message));
  }, []);

  // Apple Music uses MusicKit JS. A developer token is signed on the server.
  async function connectApple() {
    try {
      const tokenRes = await fetch("/api/apple-token");
      if (!tokenRes.ok) throw new Error("Configure Apple Music developer credentials in the backend first.");
      const { token } = await tokenRes.json();
      if (!window.MusicKit) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://js-cdn.music.apple.com/musickit/v3/musickit.js";
          s.onload = () => resolve(); s.onerror = () => reject(new Error("Could not load MusicKit"));
          document.head.appendChild(s);
        });
      }
      await window.MusicKit.configure({ developerToken: token, app: { name: "NOCTURNE", build: "1.0.0" } });
      const music = window.MusicKit.getInstance();
      await music.authorize();
      setAppleMusic(music); setProvider("APPLE MUSIC");
      const data = await music.api.music("/v1/me/library/playlists", { limit: 25 });
      const list: Track[] = (data.data?.data || []).map((p: any) => ({
        id: p.id, name: p.attributes?.name || "Untitled playlist",
        artist: "Apple Music Library", source: "APPLE MUSIC"
      }));
      setTracks(list.length ? list : demoTracks);
      setStatus(`APPLE MUSIC CONNECTED · ${list.length} PLAYLISTS`);
    } catch (e: any) { setStatus(e.message || "Apple Music connection failed."); }
  }

  // YouTube OAuth via Google Identity Services; API key is used for public metadata.
  function connectYouTube() {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return setStatus("Add NEXT_PUBLIC_GOOGLE_CLIENT_ID to .env.local");
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: "https://www.googleapis.com/auth/youtube.readonly",
        callback: async (response: any) => {
          if (response.access_token) {
            setYtToken(response.access_token); setProvider("YOUTUBE");
            await loadYouTubePlaylists(response.access_token);
          }
        }
      });
      client.requestAccessToken();
    };
    document.head.appendChild(script);
  }

  async function loadYouTubePlaylists(token: string) {
    const res = await fetch("https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error("Could not load YouTube playlists.");
    const data = await res.json();
    const list: Track[] = (data.items || []).map((p: any) => ({
      id: p.id, name: p.snippet.title, artist: `${p.contentDetails?.itemCount ?? 0} videos`,
      source: "YOUTUBE", image: p.snippet.thumbnails?.medium?.url
    }));
    setTracks(list.length ? list : demoTracks);
    setStatus(`YOUTUBE CONNECTED · ${list.length} PLAYLISTS`);
  }

  async function playSelected(track: Track) {
    setCurrent(track);
    if (track.source === "YOUTUBE") {
      // For a playlist, open its YouTube playlist in the embedded player.
      setYtVideo(track.id); setStatus("YOUTUBE PLAYLIST SELECTED · EMBEDDED PLAYBACK");
    } else if (track.source === "APPLE MUSIC" && appleMusic) {
      try { await appleMusic.setQueue({ song: track.id }); await appleMusic.play(); setPlaying(true); }
      catch { setStatus("Apple Music could not start this item. Check subscription and playback availability."); }
    } else if (track.source === "SPOTIFY") {
      setStatus("Spotify playlist selected. Start playback from an active Spotify device or use the Spotify player.");
    } else {
      setPlaying(true);
    }
  }

  return (
    <main className="shell">
      <div className="ambient ambientOne" /><div className="ambient ambientTwo" />
      <header className="topbar">
        <a className="brand" href="#"><span className="brandMark">N</span> NOCTURNE<span className="brandDot">.</span></a>
        <div className="topMeta"><span className="liveDot" /> PERSONAL SOUNDSPACE <span className="topDivider">/</span> VOL. 001</div>
        <button className="iconButton" aria-label="Settings">☷</button>
      </header>

      <section className="hero">
        <div className="eyebrow"><span /> NOW IN THE DARK <span className="eyebrowLine" /></div>
        <div className="visualizer">
          <div className="visualizerTop"><span>NOCTURNE RADIO</span><span>01 — 04</span></div>
          <div className="lyricStack">
            <p className="lyric faded">{lyrics[0]}</p>
            <p className="lyric active">{lyrics[1]}</p>
            <p className="lyric next">{lyrics[2]}</p>
            <p className="lyric faded">{lyrics[3]}</p>
          </div>
          <div className="visualizerBottom"><span>LYRIC DISPLAY · PREVIEW</span><span>✳  03:17</span></div>
          <div className="scanline" />
        </div>
        <div className="trackInfo">
          <div className="cover"><span>Ｎ</span><small>AFTER<br/>HOURS</small></div>
          <div className="trackText"><span className="eyebrow">CURRENTLY SELECTED</span><h1>{current.name}</h1><p>{current.artist} <span>·</span> {current.source}</p></div>
          <div className="trackActions"><button onClick={() => setPlaying(!playing)} className="playButton">{playing ? "Ⅱ" : "▶"}</button><button className="smallAction" onClick={() => setProgress(0)}>↻</button></div>
        </div>
        <div className="progressArea"><div className="timeLabels"><span>01:12</span><span>03:17</span></div><div className="progressTrack"><div style={{ width: `${progress}%` }} /></div></div>
      </section>

      <section className="workspace">
        <div className="sectionHead"><div><span className="eyebrow">YOUR SOUND, YOUR SPACE</span><h2>Library <span>／</span> Connections</h2></div><span className="status">{status}</span></div>
        <div className="providers">
          <button className={`provider spotify ${provider === "SPOTIFY" ? "selected" : ""}`} onClick={connectSpotify}><b>◉</b><span><strong>Spotify</strong><small>CONNECT ACCOUNT</small></span><i>↗</i></button>
          <button className={`provider apple ${provider === "APPLE MUSIC" ? "selected" : ""}`} onClick={connectApple}><b>♫</b><span><strong>Apple Music</strong><small>CONNECT ACCOUNT</small></span><i>↗</i></button>
          <button className={`provider youtube ${provider === "YOUTUBE" ? "selected" : ""}`} onClick={connectYouTube}><b>▶</b><span><strong>YouTube</strong><small>CONNECT ACCOUNT</small></span><i>↗</i></button>
        </div>
        <div className="libraryHead"><div><span className="eyebrow">COLLECTED AUDIO</span><h3>Your playlists</h3></div><span className="count">{tracks.length.toString().padStart(2,"0")} ITEMS</span></div>
        <div className="playlistGrid">
          {tracks.map((track, i) => <button className={`playlist ${current.id === track.id ? "playing" : ""}`} key={track.id} onClick={() => playSelected(track)}>
            <div className="playlistArt" style={track.image ? { backgroundImage: `linear-gradient(0deg,#090608aa,#09060822),url(${track.image})`, backgroundSize:"cover", backgroundPosition:"center" } : {}}>
              {!track.image && <span>{String(i+1).padStart(2,"0")}</span>}<b>{current.id === track.id && playing ? "Ⅱ" : "▶"}</b>
            </div><div className="playlistMeta"><strong>{track.name}</strong><small>{track.artist}</small></div><span className="playlistSource">{track.source}</span>
          </button>)}
        </div>
        {ytVideo && <div className="youtubePlayer"><iframe title="YouTube playlist player" src={`https://www.youtube-nocookie.com/embed/videoseries?list=${ytVideo}&autoplay=0`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>}
      </section>
      <footer><span>NOCTURNE © 2026</span><span>MADE FOR THE HOURS THAT FEEL LIKE FOREVER</span><span>PHASE 001</span></footer>
    </main>
  );
}