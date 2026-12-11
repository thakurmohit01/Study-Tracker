/**
 * Browser WebRTC provider for Expo Web.
 */
export function getWebRTC() {
  if (
    typeof window === 'undefined' ||
    typeof window.RTCPeerConnection === 'undefined' ||
    !navigator?.mediaDevices?.getUserMedia
  ) {
    return null;
  }
  return {
    RTCPeerConnection: window.RTCPeerConnection,
    RTCSessionDescription: window.RTCSessionDescription,
    RTCIceCandidate: window.RTCIceCandidate,
    MediaStream: window.MediaStream,
    mediaDevices: navigator.mediaDevices,
    isNative: false,
  };
}
