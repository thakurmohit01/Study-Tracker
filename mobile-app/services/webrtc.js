import { NativeModules } from 'react-native';

/**
 * Native WebRTC provider for Android/iOS Expo Dev Builds & EAS APK/IPA builds.
 * Checks NativeModules.WebRTCModule first so Expo Go never triggers a redbox error.
 */
export function getWebRTC() {
  if (!NativeModules || !NativeModules.WebRTCModule) {
    return null;
  }

  try {
    // eslint-disable-next-line global-require
    const webrtc = require('react-native-webrtc');
    if (!webrtc?.RTCPeerConnection || !webrtc?.mediaDevices) {
      return null;
    }
    return {
      RTCPeerConnection: webrtc.RTCPeerConnection,
      RTCSessionDescription: webrtc.RTCSessionDescription,
      RTCIceCandidate: webrtc.RTCIceCandidate,
      MediaStream: webrtc.MediaStream,
      mediaDevices: webrtc.mediaDevices,
      isNative: true,
    };
  } catch {
    return null;
  }
}
