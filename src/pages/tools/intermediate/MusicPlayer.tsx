import { useState, useRef, useEffect } from "react";
import { Music, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const playlist = [
  { id: "1", title: "Ambient Dreams", artist: "Nature Sounds", duration: 180, color: "from-purple-500 to-pink-500" },
  { id: "2", title: "Ocean Waves", artist: "Relaxation", duration: 240, color: "from-blue-500 to-cyan-500" },
  { id: "3", title: "Forest Morning", artist: "Nature Sounds", duration: 200, color: "from-green-500 to-emerald-500" },
  { id: "4", title: "City Nights", artist: "Urban Beats", duration: 210, color: "from-orange-500 to-red-500" },
  { id: "5", title: "Mountain Echo", artist: "Meditation", duration: 300, color: "from-indigo-500 to-purple-500" },
];

const MusicPlayer = () => {
  const [currentTrack, setCurrentTrack] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const track = playlist[currentTrack];

  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(() => {
        setProgress((p) => {
          if (p >= track.duration) {
            nextTrack();
            return 0;
          }
          return p + 1;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isPlaying, track.duration]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const togglePlay = () => setIsPlaying(!isPlaying);

  const nextTrack = () => {
    setCurrentTrack((c) => (c + 1) % playlist.length);
    setProgress(0);
  };

  const prevTrack = () => {
    if (progress > 3) {
      setProgress(0);
    } else {
      setCurrentTrack((c) => (c - 1 + playlist.length) % playlist.length);
      setProgress(0);
    }
  };

  const handleSeek = (value: number[]) => {
    setProgress(value[0]);
  };

  const selectTrack = (index: number) => {
    setCurrentTrack(index);
    setProgress(0);
    setIsPlaying(true);
  };

  return (
    <UtilityToolLayout
      title="Music Player"
      description="Audio playback with playlist and controls"
      icon={Music}
      colorClass="bg-purple-500"
    >
      <div className="max-w-2xl mx-auto space-y-6">
        <div className={cn("rounded-2xl p-8 bg-gradient-to-br text-white", track.color)}>
          <div className="text-center mb-8">
            <div className="w-32 h-32 mx-auto rounded-full bg-white/20 flex items-center justify-center mb-4">
              <Music className={cn("h-16 w-16", isPlaying && "animate-pulse")} />
            </div>
            <h2 className="text-2xl font-bold">{track.title}</h2>
            <p className="text-white/70">{track.artist}</p>
          </div>

          <div className="space-y-4">
            <Slider
              value={[progress]}
              max={track.duration}
              step={1}
              onValueChange={handleSeek}
              className="cursor-pointer"
            />
            <div className="flex justify-between text-sm text-white/70">
              <span>{formatTime(progress)}</span>
              <span>{formatTime(track.duration)}</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 mt-6">
            <Button variant="ghost" size="icon" onClick={prevTrack} className="text-white hover:bg-white/20">
              <SkipBack className="h-6 w-6" />
            </Button>
            <Button size="icon" onClick={togglePlay} className="h-14 w-14 rounded-full bg-white text-gray-900 hover:bg-white/90">
              {isPlaying ? <Pause className="h-7 w-7" /> : <Play className="h-7 w-7 ml-1" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={nextTrack} className="text-white hover:bg-white/20">
              <SkipForward className="h-6 w-6" />
            </Button>
          </div>

          <div className="flex items-center gap-3 mt-6 max-w-[200px] mx-auto">
            <Button variant="ghost" size="icon" onClick={() => setIsMuted(!isMuted)} className="text-white hover:bg-white/20">
              {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </Button>
            <Slider
              value={[isMuted ? 0 : volume]}
              max={100}
              step={1}
              onValueChange={([v]) => { setVolume(v); setIsMuted(false); }}
            />
          </div>
        </div>

        <div className="rounded-xl border bg-card">
          <h3 className="font-semibold p-4 border-b">Playlist</h3>
          <div className="divide-y">
            {playlist.map((t, i) => (
              <button
                key={t.id}
                onClick={() => selectTrack(i)}
                className={cn(
                  "w-full flex items-center gap-4 p-4 text-left hover:bg-muted/50 transition-colors",
                  currentTrack === i && "bg-muted"
                )}
              >
                <div className={cn("h-10 w-10 rounded-lg bg-gradient-to-br flex items-center justify-center text-white", t.color)}>
                  {currentTrack === i && isPlaying ? (
                    <span className="flex gap-0.5">
                      <span className="w-1 h-3 bg-white rounded animate-pulse" />
                      <span className="w-1 h-4 bg-white rounded animate-pulse delay-75" />
                      <span className="w-1 h-2 bg-white rounded animate-pulse delay-150" />
                    </span>
                  ) : (
                    <Music className="h-5 w-5" />
                  )}
                </div>
                <div className="flex-1">
                  <p className={cn("font-medium", currentTrack === i && "text-primary")}>{t.title}</p>
                  <p className="text-sm text-muted-foreground">{t.artist}</p>
                </div>
                <span className="text-sm text-muted-foreground">{formatTime(t.duration)}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          Demo player - no actual audio playback. Shows UI interactions only.
        </p>
      </div>
    </UtilityToolLayout>
  );
};

export default MusicPlayer;
