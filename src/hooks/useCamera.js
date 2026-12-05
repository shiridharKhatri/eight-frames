import { useCallback, useEffect, useRef, useState } from 'react';
import { openCamera, stopStream, listCameras, classifyCameraError, describeTrack } from '../engine/camera.js';

/**
 * Owns the MediaStream. Guarantees a single live stream, stops tracks on stop/unmount,
 * and reports interruptions (unplugged camera, OS taking the device) via onInterrupted.
 */
export function useCamera({ onInterrupted } = {}) {
  const [status, setStatus] = useState('idle'); // idle | requesting | ready | error
  const [error, setError] = useState(null);
  const [stream, setStream] = useState(null);
  const [devices, setDevices] = useState([]);
  const [info, setInfo] = useState(null);
  const streamRef = useRef(null);
  const requestId = useRef(0);
  const interruptedRef = useRef(onInterrupted);
  interruptedRef.current = onInterrupted;
  const lastOpts = useRef({ facingMode: 'user' });

  const release = useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;
    setStream(null);
  }, []);

  const start = useCallback(async (opts = {}) => {
    const id = ++requestId.current;
    const merged = { ...lastOpts.current, ...opts };
    lastOpts.current = merged;
    setStatus('requesting');
    setError(null);
    try {
      const s = await openCamera(merged);
      if (id !== requestId.current) {
        // a newer request (or stop) superseded this one
        stopStream(s);
        return { stream: null, error: null, superseded: true };
      }
      stopStream(streamRef.current);
      streamRef.current = s;
      setStream(s);
      setInfo(describeTrack(s));
      const track = s.getVideoTracks()[0];
      if (track) {
        track.addEventListener('ended', () => {
          if (streamRef.current !== s) return;
          streamRef.current = null;
          setStream(null);
          setStatus('error');
          setError('interrupted');
          interruptedRef.current?.('interrupted');
        });
      }
      setStatus('ready');
      listCameras().then(setDevices);
      return { stream: s, error: null };
    } catch (err) {
      if (id !== requestId.current) return { stream: null, error: null, superseded: true };
      const code = classifyCameraError(err);
      setStatus('error');
      setError(code);
      return { stream: null, error: code };
    }
  }, []);

  const stop = useCallback(() => {
    requestId.current++;
    release();
    setStatus('idle');
  }, [release]);

  const switchTo = useCallback((deviceId) => start({ deviceId, facingMode: undefined }), [start]);
  const flipFacing = useCallback(() => {
    const next = (info?.facingMode || lastOpts.current.facingMode) === 'environment' ? 'user' : 'environment';
    return start({ deviceId: undefined, facingMode: next });
  }, [start, info]);

  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return undefined;
    const onChange = async () => setDevices(await listCameras());
    md.addEventListener('devicechange', onChange);
    return () => md.removeEventListener('devicechange', onChange);
  }, []);

  // stop the camera if the page is being closed / unloaded
  useEffect(() => {
    const onHide = () => stopStream(streamRef.current);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      requestId.current++;
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  return { status, error, stream, devices, info, start, stop, switchTo, flipFacing, setError };
}
