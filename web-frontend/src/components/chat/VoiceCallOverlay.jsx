import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneOff,
  Users,
} from 'lucide-react';
import React, { useEffect, useRef } from 'react';

import { useAuth } from '../../context/AuthContext.jsx';
import { useChat } from '../../context/ChatContext.jsx';
import { LetterAvatar } from '../LetterAvatar.jsx';

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function RemoteAudioPlayer({ stream }) {
  const audioRef = useRef(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !stream) return;
    el.srcObject = stream;
    el.play().catch(() => {});
  }, [stream]);

  return <audio ref={audioRef} autoPlay playsInline style={{ display: 'none' }} />;
}

export function VoiceCallOverlay() {
  const { user } = useAuth();
  const {
    callState,
    activeCall,
    incomingCall,
    participants,
    isMuted,
    isMinimized,
    setIsMinimized,
    durationSec,
    callNotice,
    acceptIncomingCall,
    declineIncomingCall,
    endCall,
    toggleMute,
  } = useChat();

  const myName = user?.fullName || (user?.username ? `@${user.username}` : 'You');

  return (
    <>
      {/* Always mount hidden audio players while in call */}
      {participants.map((p) =>
        p.stream ? <RemoteAudioPlayer key={p.userId} stream={p.stream} /> : null
      )}

      {/* Non-blocking status notice */}
      {callNotice && (
        <div className="voice-notice-toast card" role="status" aria-live="polite">
          <PhoneCall size={15} color="var(--accent)" aria-hidden="true" />
          <span>{callNotice}</span>
        </div>
      )}

      {/* Incoming Call Modal */}
      {callState === 'incoming' && incomingCall && (
        <div className="chat-modal-backdrop" role="dialog" aria-modal="true" aria-label="Incoming voice call">
          <div className="voice-call-modal card">
            <div className="voice-ring-pulse">
              <LetterAvatar
                name={incomingCall.type === 'group' ? incomingCall.title : incomingCall.fromName}
                size="lg"
              />
            </div>

            <div className="voice-call-heading">
              <h2 className="voice-call-title">
                {incomingCall.type === 'group' ? incomingCall.title : incomingCall.fromName}
              </h2>
              <p className="muted voice-call-sub">
                {incomingCall.type === 'group'
                  ? `${incomingCall.fromName} started a group voice call`
                  : 'Incoming voice call…'}
              </p>
            </div>

            <div className="voice-call-controls">
              <button
                type="button"
                className="btn btn-danger voice-ctrl-btn"
                onClick={declineIncomingCall}
                aria-label="Decline call">
                <PhoneOff size={18} aria-hidden="true" />
                <span>Decline</span>
              </button>
              <button
                type="button"
                className="btn btn-success voice-ctrl-btn"
                onClick={acceptIncomingCall}
                aria-label="Accept call">
                <Phone size={18} aria-hidden="true" />
                <span>{incomingCall.type === 'group' ? 'Join' : 'Accept'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active / Calling UI */}
      {(callState === 'calling' || callState === 'active') && activeCall && (
        isMinimized ? (
          <div className="voice-mini-bar card" role="region" aria-label="Active voice call">
            <div className="voice-mini-info">
              <span className="voice-live-dot" aria-hidden="true" />
              <div className="voice-mini-text">
                <span className="voice-mini-title">{activeCall.title}</span>
                <span className="voice-mini-sub">
                  {callState === 'calling'
                    ? 'Ringing…'
                    : `${formatDuration(durationSec)} · ${participants.length + 1} in call`}
                </span>
              </div>
            </div>

            <div className="voice-mini-actions">
              <button
                type="button"
                className={`btn btn-xs chat-icon-btn ${isMuted ? 'btn-danger' : 'btn-outline'}`}
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}>
                {isMuted ? <MicOff size={15} /> : <Mic size={15} />}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-xs chat-icon-btn"
                onClick={() => setIsMinimized(false)}
                aria-label="Expand call view">
                <Maximize2 size={15} />
              </button>
              <button
                type="button"
                className="btn btn-danger btn-xs chat-icon-btn"
                onClick={endCall}
                aria-label="Hang up">
                <PhoneOff size={15} />
              </button>
            </div>
          </div>
        ) : (
          <div className="chat-modal-backdrop" role="dialog" aria-modal="true" aria-label="Voice call">
            <div className="voice-call-modal voice-call-active-modal card">
              <div className="voice-modal-topbar">
                <span className="voice-badge">
                  {activeCall.type === 'group' ? (
                    <Users size={13} aria-hidden="true" />
                  ) : (
                    <PhoneCall size={13} aria-hidden="true" />
                  )}
                  <span>
                    {activeCall.type === 'group' ? 'Group Voice Call' : 'Voice Call'}
                  </span>
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-xs chat-icon-btn"
                  onClick={() => setIsMinimized(true)}
                  aria-label="Minimize call">
                  <Minimize2 size={15} />
                </button>
              </div>

              <div className="voice-call-heading">
                <h2 className="voice-call-title">{activeCall.title}</h2>
                <p className="muted voice-call-sub">
                  {callState === 'calling'
                    ? 'Ringing… waiting for response'
                    : `${formatDuration(durationSec)} · Connected (${participants.length + 1})`}
                </p>
              </div>

              <div className="voice-participants-grid">
                {/* Local user tile */}
                <div className="voice-participant-tile">
                  <div className="voice-participant-avatar-wrap">
                    <LetterAvatar name={myName} size="md" />
                    {isMuted && (
                      <span className="voice-muted-badge" aria-label="Muted">
                        <MicOff size={11} />
                      </span>
                    )}
                  </div>
                  <span className="voice-participant-name">{myName} (You)</span>
                </div>

                {/* Remote participants */}
                {participants.map((p) => (
                  <div key={p.userId} className="voice-participant-tile">
                    <div className="voice-participant-avatar-wrap">
                      <LetterAvatar name={p.name} size="md" />
                      {p.muted && (
                        <span className="voice-muted-badge" aria-label="Muted">
                          <MicOff size={11} />
                        </span>
                      )}
                    </div>
                    <span className="voice-participant-name">
                      {p.name}
                      {!p.connected ? ' (connecting…)' : ''}
                    </span>
                  </div>
                ))}
              </div>

              <div className="voice-call-controls">
                <button
                  type="button"
                  className={`btn voice-ctrl-btn ${isMuted ? 'btn-soft' : 'btn-outline'}`}
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}>
                  {isMuted ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
                  <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger voice-ctrl-btn"
                  onClick={endCall}
                  aria-label="End call">
                  <PhoneOff size={18} aria-hidden="true" />
                  <span>{activeCall.type === 'group' ? 'Leave call' : 'Hang up'}</span>
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </>
  );
}
