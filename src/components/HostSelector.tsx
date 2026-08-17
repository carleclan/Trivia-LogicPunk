import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HostPersona, HostVoice } from '../types';
import { PRESET_HOSTS } from '../data/hosts';
import { HostAvatar } from './HostAvatar';
import {
  Volume2,
  Check,
  Plus,
  Sparkles,
  Loader2,
  Radio,
  Sliders,
  ChevronRight,
  HelpCircle,
} from 'lucide-react';
import { soundEngine } from '../lib/audio';

interface HostSelectorProps {
  selectedHost: HostPersona;
  onSelectHost: (host: HostPersona) => void;
  onCustomHostCreated?: (customHost: HostPersona) => void;
}

const VOICE_OPTIONS: { id: HostVoice; label: string; desc: string }[] = [
  { id: 'Charon', label: 'Charon', desc: 'Deep, aristocratic, distinguished British/formal' },
  { id: 'Zephyr', label: 'Zephyr', desc: 'Energetic, modern, fast-paced & cyberpunk' },
  { id: 'Puck', label: 'Puck', desc: 'Playful, curious, eccentric & animated' },
  { id: 'Fenrir', label: 'Fenrir', desc: 'Booming, commanding, aggressive & motivational' },
  { id: 'Kore', label: 'Kore', desc: 'Calm, crisp, deadpan & sarcastic' },
];

export const HostSelector: React.FC<HostSelectorProps> = ({
  selectedHost,
  onSelectHost,
  onCustomHostCreated,
}) => {
  const [testingHostId, setTestingHostId] = useState<string | null>(null);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);

  // Custom host form state
  const [customName, setCustomName] = useState('');
  const [customTagline, setCustomTagline] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [customVoice, setCustomVoice] = useState<HostVoice>('Zephyr');
  const [customPrompt, setCustomPrompt] = useState('');
  const [customWelcome, setCustomWelcome] = useState('');
  const [isTestingCustomVoice, setIsTestingCustomVoice] = useState(false);

  const handleTestVoice = async (host: HostPersona, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      setTestingHostId(host.id);
      soundEngine.playSound('click');

      const sampleQuote =
        host.catchphrases.welcome[0] ||
        `Hello there! I am ${host.name}, your trivia host. Let us test your knowledge!`;

      const res = await fetch('/api/host/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sampleQuote,
          voice: host.voice,
          stylePrompt: `Speak enthusiastically as ${host.name}`,
        }),
      });

      if (!res.ok) throw new Error('TTS failed');
      const data = await res.json();
      if (data.audioWav) {
        soundEngine.playWavBase64(
          data.audioWav,
          () => {},
          () => setTestingHostId(null)
        );
      } else {
        setTestingHostId(null);
      }
    } catch (err) {
      console.warn('Voice preview error:', err);
      setTestingHostId(null);
    }
  };

  const handleSaveCustomHost = () => {
    if (!customName.trim()) return;

    const newHost: HostPersona = {
      id: `custom_${Date.now()}`,
      name: customName.trim(),
      tagline: customTagline.trim() || 'Custom AI Persona',
      description: customDescription.trim() || 'A uniquely designed custom AI host.',
      voice: customVoice,
      avatarSeed: 'custom',
      themeColor: 'from-indigo-600 to-purple-900',
      accentBg: 'bg-indigo-600',
      personalityTraits: ['Custom', 'Dynamic'],
      catchphrases: {
        welcome: [
          customWelcome.trim() || `Welcome! I am ${customName}. Let the trivia showdown commence!`
        ],
        correct: ['Spot on! Brilliant answer!'],
        wrong: ['Incorrect! Better luck on the next one!'],
        streak: ['You are on fire! Keep this momentum!'],
        victory: ['Outstanding triumph! You conquered the game!'],
        defeat: ['Game over! A valiant effort!'],
        hint: ['Here is a clue from my personal vault...']
      },
      systemPrompt:
        customPrompt.trim() ||
        `You are ${customName}, a charismatic trivia show host with the tagline "${customTagline}". Give fun 1-2 sentence reactions.`
    };

    onSelectHost(newHost);
    if (onCustomHostCreated) onCustomHostCreated(newHost);
    setIsCustomModalOpen(false);
    soundEngine.playSound('lifeline');
  };

  return (
    <div className="w-full space-y-4" id="host-selector-container">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400" />
            Choose Your AI Host Personality
          </h3>
          <p className="text-xs text-zinc-400">
            Each host features real-time voice, custom humor, commentary, and dynamic banter.
          </p>
        </div>

        <button
          type="button"
          id="btn-open-custom-host"
          onClick={() => {
            soundEngine.playSound('click');
            setIsCustomModalOpen(true);
          }}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-cyan-300 border border-zinc-700 hover:border-cyan-500/50 transition-all shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Custom Host</span>
        </button>
      </div>

      {/* Host Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {PRESET_HOSTS.map((host) => {
          const isSelected = selectedHost.id === host.id;
          const isTestingThis = testingHostId === host.id;

          return (
            <motion.div
              key={host.id}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => {
                soundEngine.playSound('click');
                onSelectHost(host);
              }}
              id={`host-card-${host.id}`}
              className={`relative cursor-pointer rounded-xl p-3.5 border transition-all text-left flex flex-col justify-between ${
                isSelected
                  ? 'bg-zinc-900 border-cyan-400 ring-2 ring-cyan-500/20 shadow-lg shadow-cyan-950/40'
                  : 'bg-zinc-900/60 hover:bg-zinc-900/90 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              {/* Selected Checkmark */}
              {isSelected && (
                <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-cyan-400 text-zinc-950 flex items-center justify-center font-bold text-xs shadow">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </div>
              )}

              {/* Host Header Info */}
              <div className="flex items-start gap-3">
                <HostAvatar
                  host={host}
                  isSpeaking={isTestingThis}
                  size="md"
                  showBadge={false}
                />

                <div className="flex-1 min-w-0 pr-5">
                  <h4 className="text-sm font-bold text-zinc-100 truncate">
                    {host.name}
                  </h4>
                  <p className="text-[11px] font-medium text-cyan-400/90 truncate">
                    {host.tagline}
                  </p>

                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {host.personalityTraits.slice(0, 2).map((t, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] bg-zinc-800/80 text-zinc-300 px-1.5 py-0.5 rounded border border-zinc-700/50"
                      >
                        {t}
                      </span>
                    ))}
                    <span className="text-[10px] bg-cyan-950/60 text-cyan-300 px-1.5 py-0.5 rounded border border-cyan-800/40">
                      🎙️ {host.voice}
                    </span>
                  </div>
                </div>
              </div>

              {/* Host Description */}
              <p className="text-xs text-zinc-400 mt-2.5 line-clamp-2 leading-relaxed">
                {host.description}
              </p>

              {/* Card Footer with Voice Test Button */}
              <div className="mt-3 pt-2.5 border-t border-zinc-800 flex items-center justify-between">
                <span className="text-[11px] text-zinc-500">
                  {isSelected ? 'Active Host' : 'Click to select'}
                </span>

                <button
                  type="button"
                  onClick={(e) => handleTestVoice(host, e)}
                  disabled={isTestingThis}
                  id={`btn-test-voice-${host.id}`}
                  className="flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition"
                  title="Test Host TTS Voice"
                >
                  {isTestingThis ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />
                      <span className="text-cyan-400">Testing...</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3 h-3 text-cyan-400" />
                      <span>Preview Voice</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Custom Host Creator Modal */}
      <AnimatePresence>
        {isCustomModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
              id="custom-host-modal"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-zinc-100">
                      Craft a Custom AI Host
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Define a personalized persona, voice style, and behavioral prompt.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCustomModalOpen(false)}
                  className="text-zinc-400 hover:text-white text-sm px-2 py-1 rounded bg-zinc-800"
                >
                  ✕
                </button>
              </div>

              {/* Form fields */}
              <div className="space-y-3 text-left">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Host Name *
                  </label>
                  <input
                    type="text"
                    id="input-custom-host-name"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Captain Trivia, Detective Holmes, Gordon Rams-AI"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Tagline / Subtitle
                  </label>
                  <input
                    type="text"
                    id="input-custom-host-tagline"
                    value={customTagline}
                    onChange={(e) => setCustomTagline(e.target.value)}
                    placeholder="e.g. The Grumpy Master Detective, Screaming Culinary Host"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                {/* Voice Selection */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    AI Speech Voice Model (Gemini TTS)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {VOICE_OPTIONS.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setCustomVoice(v.id)}
                        className={`p-2 rounded-lg border text-left flex items-center justify-between text-xs transition ${
                          customVoice === v.id
                            ? 'bg-cyan-950/60 border-cyan-400 text-cyan-200'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-zinc-200">{v.label}</div>
                          <div className="text-[10px] text-zinc-400 leading-tight">{v.desc}</div>
                        </div>
                        {customVoice === v.id && (
                          <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Personality & System Prompt
                  </label>
                  <textarea
                    rows={3}
                    id="input-custom-host-prompt"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="e.g. You are a pirate captain trivia host. You speak with heavy nautical slang ('Ahoy!', 'Shiver me timbers!'), boast about buried treasure, and roast contestants who miss easy questions."
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-100 focus:outline-none focus:border-cyan-500 leading-relaxed font-sans"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Welcome Catchphrase
                  </label>
                  <input
                    type="text"
                    id="input-custom-host-welcome"
                    value={customWelcome}
                    onChange={(e) => setCustomWelcome(e.target.value)}
                    placeholder="e.g. Welcome aboard my trivia galleon! Let's see if yer brain be made of gold or seaweed!"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsCustomModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 bg-zinc-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-save-custom-host"
                  onClick={handleSaveCustomHost}
                  disabled={!customName.trim()}
                  className="px-4 py-2 text-xs font-bold text-zinc-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 disabled:pointer-events-none rounded-lg shadow-sm shadow-cyan-400/20"
                >
                  Activate Custom Host
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
