type CallSignal = {
  id: number
  type: string
  payload: Record<string, any>
  created_at?: string
}

const RELAY_SERVER: RTCIceServer = {
  urls: [
    'turn:global.relay.metered.ca:80',
    'turn:global.relay.metered.ca:80?transport=tcp',
    'turn:global.relay.metered.ca:443',
    'turns:global.relay.metered.ca:443?transport=tcp'
  ],
  username: 'openrelayproject',
  credential: 'openrelayproject'
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  RELAY_SERVER
]

function withRelay (servers: RTCIceServer[]) {
  const hasTurn = servers.some((server) => {
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls]
    return urls.some(url => typeof url === 'string' && url.startsWith('turn'))
  })
  return hasTurn ? servers : [...servers, RELAY_SERVER]
}

export function useWebRtcCall (
  role: 'doctor' | 'patient',
  video: boolean,
  fetchSignals: (afterId?: number) => Promise<CallSignal[]>,
  sendSignal: (type: string, payload: Record<string, any>) => Promise<void>,
  getIceServers: () => Promise<RTCIceServer[]>
) {
  const localStream = ref<MediaStream | null>(null)
  const remoteStream = ref<MediaStream | null>(null)
  const remoteMediaReady = ref(false)
  const peerConnection = ref<RTCPeerConnection | null>(null)
  const isCallActive = ref(false)
  const isStarting = ref(false)
  const isConnected = ref(false)
  const peerPresent = ref(false)
  const peerLeft = ref(false)
  const isMuted = ref(false)
  const isVideoOff = ref(false)
  const callError = ref<string | null>(null)
  const connectionState = ref<RTCPeerConnectionState | 'new'>('new')

  let mySession = ''
  let remoteSessionId = ''
  let offeredForSession: string | null = null
  let appliedOfferSdp = ''
  let answeredOfferSdp = ''
  let readySent = false
  let ended = false
  let lastProcessedId = 0
  let pollTimer: ReturnType<typeof setInterval> | null = null
  let pollRunning = false
  let localIceOpen = false
  let operation: Promise<void> = Promise.resolve()
  let lastIceRestartAt = 0
  let lastOfferAttemptAt = 0
  let offerSentAt = 0
  let currentOfferId = ''
  let lastLocalAnswerSdp = ''
  let generation = 0
  let videoRetries = 0
  let videoRetryTimer: ReturnType<typeof setTimeout> | null = null
  let iceServers: RTCIceServer[] = DEFAULT_ICE_SERVERS

  const processedSignalIds = new Set<number>()
  const signalFailures = new Map<number, number>()
  const pendingRemoteIce: RTCIceCandidateInit[] = []
  const pendingLocalIce: RTCIceCandidateInit[] = []

  function enqueue (task: () => Promise<void>) {
    const run = operation.then(task, task)
    operation = run.then(() => {}, () => {})
    return run
  }

  function errorMessage (error: unknown, fallback: string) {
    if (error && typeof error === 'object' && 'message' in error && (error as { message?: string }).message) {
      return String((error as { message: string }).message)
    }
    return fallback
  }

  async function getLocalStream () {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera and microphone access is not supported in this browser.')
    }
    const audio = { echoCancellation: true, noiseSuppression: true }
    let stream: MediaStream
    if (!video) {
      stream = await navigator.mediaDevices.getUserMedia({ audio, video: false })
    } else {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio,
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 640 }, aspectRatio: { ideal: 0.75 } }
        })
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio, video: { facingMode: 'user' } })
      }
    }
    if (video && stream.getVideoTracks().length === 0) {
      stream.getTracks().forEach(track => track.stop())
      throw new Error('No video track from the camera.')
    }
    localStream.value = stream
    isMuted.value = false
    isVideoOff.value = false
    return stream
  }

  function addLocalTracks (pc: RTCPeerConnection) {
    const stream = localStream.value
    if (!stream) return
    stream.getAudioTracks().forEach((track) => {
      pc.addTrack(track, stream)
    })
    if (!video) return
    const videoTrack = stream.getVideoTracks()[0]
    if (videoTrack) {
      pc.addTrack(videoTrack, stream)
      return
    }
    // Keep a video section in the call so the camera can be turned back on
    // without a second round of signaling.
    pc.addTransceiver('video', { direction: 'sendrecv', streams: [stream] })
  }

  function refreshRemoteReady () {
    const tracks = remoteStream.value?.getTracks() ?? []
    const live = (track: MediaStreamTrack) => track.readyState === 'live' && !track.muted && track.enabled
    remoteMediaReady.value = video
      ? tracks.some(track => track.kind === 'video' && live(track))
      : tracks.some(live)
    if (remoteMediaReady.value) {
      clearVideoRetry()
      videoRetries = 0
    }
  }

  function publishRemoteTrack (track: MediaStreamTrack) {
    track.enabled = true
    const current = remoteStream.value ?? new MediaStream()
    for (const existing of current.getTracks()) {
      if (existing !== track && existing.kind === track.kind) current.removeTrack(existing)
    }
    if (!current.getTracks().includes(track)) current.addTrack(track)
    remoteStream.value = new MediaStream(current.getTracks())
    const mark = () => {
      refreshRemoteReady()
      if (remoteStream.value?.getTracks().includes(track)) {
        remoteStream.value = new MediaStream(remoteStream.value.getTracks())
      }
    }
    track.onunmute = mark
    track.onmute = mark
    track.onended = mark
    refreshRemoteReady()
  }

  function clearVideoRetry () {
    if (!videoRetryTimer) return
    clearTimeout(videoRetryTimer)
    videoRetryTimer = null
  }

  function closePeer () {
    clearVideoRetry()
    const pc = peerConnection.value
    peerConnection.value = null
    if (pc) {
      try {
        pc.getTransceivers().forEach((transceiver) => {
          try { transceiver.stop() } catch { /* already stopped */ }
        })
      } catch { /* a closed connection has no transceivers */ }
      pc.ontrack = null
      pc.onicecandidate = null
      pc.onconnectionstatechange = null
      pc.close()
    }
    remoteStream.value?.getTracks().forEach((track) => {
      track.onunmute = null
      track.onmute = null
      track.onended = null
      track.stop()
    })
    remoteStream.value = null
    remoteMediaReady.value = false
    pendingRemoteIce.length = 0
    pendingLocalIce.length = 0
    localIceOpen = false
    appliedOfferSdp = ''
    answeredOfferSdp = ''
    lastLocalAnswerSdp = ''
    connectionState.value = 'new'
    isConnected.value = false
  }

  function scheduleVideoRetry () {
    if (!video || role !== 'doctor' || videoRetryTimer || videoRetries >= 2) return
    videoRetryTimer = setTimeout(() => {
      videoRetryTimer = null
      if (ended || remoteMediaReady.value || !remoteSessionId) return
      if (videoRetries >= 2) return
      videoRetries += 1
      lastOfferAttemptAt = Date.now()
      offeredForSession = null
      void enqueue(() => offerTo(remoteSessionId)).catch(() => {})
    }, 8000)
  }

  function videoSenderOf (pc: RTCPeerConnection) {
    return pc.getSenders().find((sender) => {
      if (sender.track?.kind === 'video') return true
      return pc.getTransceivers().some(transceiver =>
        transceiver.sender === sender && transceiver.receiver.track?.kind === 'video'
      )
    })
  }

  async function flushLocalIce () {
    localIceOpen = true
    const queued = pendingLocalIce.splice(0)
    for (const payload of queued) {
      try {
        await sendSignal('ice-candidate', payload)
      } catch {
        // A missed candidate can still be recovered by the ones that follow.
      }
    }
  }

  function iceCandidateInit (payload: Record<string, any>): RTCIceCandidateInit | null {
    const line = typeof payload.candidate === 'string' ? payload.candidate.trim() : ''
    if (!line) return null
    const init: RTCIceCandidateInit = { candidate: line }
    if (typeof payload.sdpMid === 'string' && payload.sdpMid) init.sdpMid = payload.sdpMid
    if (typeof payload.sdpMLineIndex === 'number') init.sdpMLineIndex = payload.sdpMLineIndex
    if (init.sdpMid === undefined && init.sdpMLineIndex === undefined) init.sdpMid = '0'
    if (typeof payload.usernameFragment === 'string' && payload.usernameFragment) {
      init.usernameFragment = payload.usernameFragment
    }
    return init
  }

  async function addRemoteCandidate (payload: Record<string, any>) {
    const pc = peerConnection.value
    const init = iceCandidateInit(payload)
    if (!pc || !init) return
    try {
      await pc.addIceCandidate(init)
    } catch {
      // A bad candidate must not abort the rest of the call.
    }
  }

  async function flushRemoteIce () {
    const pc = peerConnection.value
    if (!pc?.remoteDescription) return
    const queued = pendingRemoteIce.splice(0)
    for (const candidate of queued) {
      const sessionId = String(candidate.sessionId || '')
      if (remoteSessionId && sessionId && sessionId !== remoteSessionId) continue
      await addRemoteCandidate(candidate)
    }
  }

  function preferVp8 (pc: RTCPeerConnection) {
    const caps = typeof RTCRtpSender !== 'undefined' ? RTCRtpSender.getCapabilities?.('video') : undefined
    if (!caps?.codecs?.length) return
    const vp8 = caps.codecs.filter(codec => codec.mimeType.toLowerCase() === 'video/vp8')
    if (!vp8.length) return
    const rest = caps.codecs.filter(codec => codec.mimeType.toLowerCase() !== 'video/vp8')
    for (const transceiver of pc.getTransceivers()) {
      const kind = transceiver.sender.track?.kind || transceiver.receiver.track?.kind
      if (kind !== 'video' || typeof transceiver.setCodecPreferences !== 'function') continue
      try {
        transceiver.setCodecPreferences([...vp8, ...rest])
      } catch {
        // This browser keeps its own codec order.
      }
    }
  }

  async function attachAnswerTracks (pc: RTCPeerConnection) {
    const stream = localStream.value
    if (!stream) return
    const tracks = stream.getTracks()
    for (const transceiver of pc.getTransceivers()) {
      const kind = transceiver.receiver.track?.kind
      if (!kind) continue
      const track = tracks.find(item => item.kind === kind)
      if (!track) continue
      try {
        transceiver.direction = 'sendrecv'
        await transceiver.sender.replaceTrack(track)
        const sender = transceiver.sender as RTCRtpSender & { setStreams?: (stream: MediaStream) => void }
        sender.setStreams?.(stream)
        transceiver.direction = 'sendrecv'
      } catch {
        // Keep the offered media section even if this track cannot be attached.
      }
    }
    if (video) {
      const sending = pc.getSenders().some(sender => sender.track?.kind === 'video' && sender.track.readyState === 'live')
      if (!sending) throw new Error('Camera was not added to the call.')
    }
  }

  async function ensureLiveLocalVideo () {
    if (!video) return
    const stream = localStream.value
    if (!stream) return
    const existing = stream.getVideoTracks()[0]
    if (existing && existing.readyState === 'live') return
    const camera = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user' }
    })
    const fresh = camera.getVideoTracks()[0]
    if (!fresh) {
      camera.getTracks().forEach(track => track.stop())
      throw new Error('No video track from the camera.')
    }
    stream.getVideoTracks().forEach((track) => {
      stream.removeTrack(track)
      track.stop()
    })
    stream.addTrack(fresh)
    camera.getTracks().filter(track => track !== fresh).forEach(track => track.stop())
  }

  function waitForLocalIce (pc: RTCPeerConnection, timeoutMs = 3000) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve()
    return new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        pc.removeEventListener('icegatheringstatechange', onChange)
        resolve()
      }
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') finish()
      }
      const timer = setTimeout(finish, timeoutMs)
      pc.addEventListener('icegatheringstatechange', onChange)
    })
  }

  function sdpSections (sdp: string) {
    const lines = sdp.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
    const sections: string[][] = []
    let current: string[] = []
    for (const line of lines) {
      if (line.startsWith('m=') && current.length) {
        sections.push(current)
        current = []
      }
      current.push(line)
    }
    if (current.length) sections.push(current)
    return sections
  }

  function mergeGatheredIce (baseSdp: string, gatheredSdp: string) {
    const base = sdpSections(baseSdp)
    const gathered = sdpSections(gatheredSdp)
    if (!base.length || base.length !== gathered.length) {
      return baseSdp.endsWith('\r\n') ? baseSdp : `${baseSdp.replace(/\n$/, '')}\r\n`
    }
    const merged = base.map((section, index) => {
      const extras = (gathered[index] || []).filter(line =>
        line.startsWith('a=candidate:') || line === 'a=end-of-candidates'
      )
      const withoutEnd = section.filter(line => line !== 'a=end-of-candidates')
      const have = new Set(withoutEnd)
      const add = extras.filter(line => line.startsWith('a=candidate:') && !have.has(line))
      const end = extras.includes('a=end-of-candidates') || section.includes('a=end-of-candidates')
      return end ? [...withoutEnd, ...add, 'a=end-of-candidates'] : [...withoutEnd, ...add]
    })
    return `${merged.flat().join('\r\n')}\r\n`
  }

  function answerSendsVideo (sdp: string) {
    const lines = sdp.replace(/\r\n/g, '\n').split('\n')
    let inVideo = false
    let direction = 'sendrecv'
    let port = ''
    for (const line of lines) {
      if (line.startsWith('m=')) {
        if (inVideo) break
        inVideo = line.startsWith('m=video ')
        if (inVideo) port = line.split(' ')[1] || ''
        continue
      }
      if (!inVideo) continue
      if (line === 'a=sendrecv' || line === 'a=sendonly' || line === 'a=recvonly' || line === 'a=inactive') {
        direction = line.slice(2)
      }
    }
    if (!inVideo || port === '0') return false
    return direction === 'sendrecv' || direction === 'sendonly'
  }

  async function publishLocalDescription (pc: RTCPeerConnection, type: RTCSdpType, sdp: string) {
    const description = sessionDescription(type, sdp)
    await pc.setLocalDescription(description)
    await waitForLocalIce(pc)
    return mergeGatheredIce(description.sdp || '', pc.localDescription?.sdp || '')
  }

  function sanitizeSdp (sdp: string): string {
    const lines = sdp.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
    const mapped = new Map<string, string>()
    const used = new Set<number>()
    const maxSsrc = 2147483647

    function remap (raw: string) {
      const value = Number(raw)
      if (!Number.isFinite(value) || value <= maxSsrc) {
        if (Number.isFinite(value)) used.add(value)
        return raw
      }
      const existing = mapped.get(raw)
      if (existing) return existing
      let next = (value % 2000000000) + 1000
      while (used.has(next)) next += 1
      used.add(next)
      const safe = String(next)
      mapped.set(raw, safe)
      return safe
    }

    const rewritten = lines.map((line) => {
      if (line.startsWith('a=ssrc-group:')) {
        const [head, ...ids] = line.split(' ')
        return [head, ...ids.map(id => /^\d+$/.test(id) ? remap(id) : id)].join(' ')
      }
      if (line.startsWith('a=ssrc:')) {
        return line.replace(/^a=ssrc:(\d+)/, (_, id: string) => `a=ssrc:${remap(id)}`)
      }
      return line
    })

    return preferVp8Sdp(`${rewritten.join('\r\n')}\r\n`)
  }

  function preferVp8Sdp (sdp: string): string {
    const lines = sdp.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
    const start = lines.findIndex(line => line.startsWith('m=video'))
    if (start < 0) return sdp.endsWith('\r\n') ? sdp : `${sdp.replace(/\n$/, '')}\r\n`
    let end = lines.length
    for (let i = start + 1; i < lines.length; i++) {
      if (lines[i].startsWith('m=')) {
        end = i
        break
      }
    }
    const section = lines.slice(start, end)
    let vp8 = ''
    const rtxOf = new Map<string, string>()
    for (const line of section) {
      const payload = line.match(/^a=rtpmap:(\d+)\s+VP8\/90000/i)
      if (payload) vp8 = payload[1]
      const apt = line.match(/^a=fmtp:(\d+)\s+apt=(\d+)/)
      if (apt) rtxOf.set(apt[2], apt[1])
    }
    if (!vp8) return `${lines.join('\r\n')}\r\n`
    const parts = section[0].split(' ')
    const payloads = parts.slice(3)
    const first = [vp8]
    const rtx = rtxOf.get(vp8)
    if (rtx) first.push(rtx)
    const rest = payloads.filter(payload => !first.includes(payload))
    section[0] = [...parts.slice(0, 3), ...first, ...rest].join(' ')
    return `${[...lines.slice(0, start), ...section, ...lines.slice(end)].join('\r\n')}\r\n`
  }

  function sessionDescription (type: RTCSdpType, sdp: string): RTCSessionDescriptionInit {
    return {
      type,
      sdp: sanitizeSdp(sdp)
    }
  }

  function localIcePayload (candidate: RTCIceCandidate | null) {
    if (!candidate || !mySession) return null
    const json = typeof candidate.toJSON === 'function'
      ? candidate.toJSON()
      : {
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex
        }
    const line = typeof json.candidate === 'string' ? json.candidate.trim() : ''
    if (!line) return null
    return {
      candidate: line,
      sdpMid: candidate.sdpMid ?? json.sdpMid ?? null,
      sdpMLineIndex: candidate.sdpMLineIndex ?? json.sdpMLineIndex ?? null,
      usernameFragment: candidate.usernameFragment ?? json.usernameFragment ?? null,
      sessionId: mySession
    }
  }

  function createPeerConnection () {
    const pc = new RTCPeerConnection({ iceServers })

    pc.onicecandidate = (event) => {
      const payload = localIcePayload(event.candidate)
      if (!payload) return
      if (!localIceOpen) {
        pendingLocalIce.push(payload)
        return
      }
      void sendSignal('ice-candidate', payload).catch(() => {})
    }

    pc.ontrack = (event) => {
      publishRemoteTrack(event.track)
    }

    pc.onconnectionstatechange = () => {
      if (peerConnection.value !== pc) return
      connectionState.value = pc.connectionState
      isConnected.value = pc.connectionState === 'connected'
      if (pc.connectionState === 'failed') {
        callError.value = 'The connection dropped. Reconnecting…'
        const now = Date.now()
        if (role === 'doctor' && remoteSessionId && now - lastIceRestartAt > 4000) {
          lastIceRestartAt = now
          const session = remoteSessionId
          offeredForSession = null
          void enqueue(() => offerTo(session)).catch(() => {})
        }
      } else if (pc.connectionState === 'connected') {
        callError.value = null
        scheduleVideoRetry()
      }
    }

    peerConnection.value = pc
    return pc
  }

  async function offerTo (peerSession: string) {
    if (!mySession || role !== 'doctor') return
    offeredForSession = peerSession
    remoteSessionId = peerSession
    try {
      closePeer()
      remoteSessionId = peerSession
      const pc = createPeerConnection()
      addLocalTracks(pc)
      preferVp8(pc)
      const offer = await pc.createOffer()
      currentOfferId = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `o-${Date.now()}-${Math.random().toString(16).slice(2)}`
      const sdp = await publishLocalDescription(pc, 'offer', offer.sdp || '')
      await sendSignal('offer', {
        type: 'offer',
        sdp,
        sessionId: mySession,
        forSession: peerSession,
        offerId: currentOfferId
      })
      offerSentAt = Date.now()
      await flushLocalIce()
    } catch (error) {
      offeredForSession = null
      currentOfferId = ''
      closePeer()
      throw error
    }
  }

  async function maybeOfferAgain () {
    if (role !== 'doctor' || ended || !mySession || !remoteSessionId || isConnected.value) return
    const pc = peerConnection.value
    const now = Date.now()
    const noAnswerYet = !pc || (
      pc.signalingState === 'have-local-offer'
      && now - offerSentAt > 12000
    )
    const failed = pc?.connectionState === 'failed'
    if (!noAnswerYet && !failed) return
    if (now - lastOfferAttemptAt < 4000) return
    lastOfferAttemptAt = now
    offeredForSession = null
    await offerTo(remoteSessionId)
  }

  async function handleReady (payload: Record<string, any>) {
    const sessionId = String(payload.sessionId || '')
    if (!sessionId) return
    peerLeft.value = false
    peerPresent.value = true
    remoteSessionId = sessionId
    if (role === 'doctor' && offeredForSession !== sessionId) {
      await offerTo(sessionId)
    }
  }

  function handleLeave (payload: Record<string, any>) {
    const sessionId = String(payload.sessionId || '')
    // A leave stored from an earlier attempt is still returned on the first poll.
    // It only means this person walked out after we had already seen them join.
    if (!peerPresent.value && !remoteSessionId) return
    if (remoteSessionId && sessionId && sessionId !== remoteSessionId) return
    peerLeft.value = true
    peerPresent.value = false
    remoteSessionId = ''
    offeredForSession = null
    currentOfferId = ''
    closePeer()
  }

  async function handleOffer (payload: Record<string, any>) {
    if (role !== 'patient' || !mySession) return
    if (payload.forSession !== mySession) return
    const sdp = String(payload.sdp || '')
    if (!sdp) return

    remoteSessionId = String(payload.sessionId || remoteSessionId || '')
    peerPresent.value = true
    peerLeft.value = false

    if (sdp === answeredOfferSdp) return

    const offerId = String(payload.offerId || '')
    const pcExisting = peerConnection.value
    if (
      sdp === appliedOfferSdp
      && lastLocalAnswerSdp
      && pcExisting?.localDescription?.type === 'answer'
    ) {
      await sendSignal('answer', {
        type: 'answer',
        sdp: lastLocalAnswerSdp,
        sessionId: mySession,
        forSession: remoteSessionId,
        offerId
      })
      answeredOfferSdp = sdp
      return
    }

    const replace = Boolean(pcExisting && (pcExisting.signalingState !== 'stable' || appliedOfferSdp))
    if (replace) closePeer()

    const pc = peerConnection.value ?? createPeerConnection()
    try {
      await ensureLiveLocalVideo()
      await pc.setRemoteDescription(sessionDescription('offer', sdp))
      appliedOfferSdp = sdp
      await attachAnswerTracks(pc)
      preferVp8(pc)
      await flushRemoteIce()
      const answer = await pc.createAnswer()
      const answerSdp = await publishLocalDescription(pc, 'answer', answer.sdp || '')
      if (video && !answerSendsVideo(answerSdp)) {
        throw new Error('Camera was not added to the call.')
      }
      lastLocalAnswerSdp = answerSdp
      await sendSignal('answer', {
        type: 'answer',
        sdp: answerSdp,
        sessionId: mySession,
        forSession: remoteSessionId,
        offerId
      })
      answeredOfferSdp = sdp
      callError.value = null
      await flushLocalIce()
    } catch (error) {
      appliedOfferSdp = ''
      answeredOfferSdp = ''
      lastLocalAnswerSdp = ''
      closePeer()
      throw error
    }
  }

  async function recoverOffer () {
    const now = Date.now()
    if (!remoteSessionId || videoRetries >= 2 || now - lastOfferAttemptAt < 4000) return
    videoRetries += 1
    lastOfferAttemptAt = now
    offeredForSession = null
    await offerTo(remoteSessionId)
  }

  async function handleAnswer (payload: Record<string, any>) {
    if (role !== 'doctor' || !mySession) return
    if (payload.forSession !== mySession) return
    if (remoteSessionId && payload.sessionId && payload.sessionId !== remoteSessionId) return
    const offerId = String(payload.offerId || '')
    if (currentOfferId && offerId && offerId !== currentOfferId) return
    const pc = peerConnection.value
    if (!pc || pc.signalingState !== 'have-local-offer') return
    const answerSdp = sessionDescription('answer', String(payload.sdp || '')).sdp || ''
    if (video && !answerSendsVideo(answerSdp)) {
      await recoverOffer()
      return
    }
    try {
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })
      await flushRemoteIce()
      scheduleVideoRetry()
    } catch {
      callError.value = 'Reconnecting…'
      await recoverOffer()
    }
  }

  async function handleIce (payload: Record<string, any>) {
    if (!iceCandidateInit(payload)) return
    const sessionId = String(payload.sessionId || '')
    if (remoteSessionId && sessionId && sessionId !== remoteSessionId) return
    const pc = peerConnection.value
    if (!pc?.remoteDescription) {
      pendingRemoteIce.push(payload)
      return
    }
    await addRemoteCandidate(payload)
  }

  async function handleSignal (signal: CallSignal) {
    const payload = signal.payload ?? {}
    if (signal.type === 'ready') {
      await handleReady(payload)
      return
    }
    if (signal.type === 'leave') {
      handleLeave(payload)
      return
    }
    if (signal.type === 'offer') {
      await handleOffer(payload)
      return
    }
    if (signal.type === 'answer') {
      await handleAnswer(payload)
      return
    }
    if (signal.type === 'ice-candidate') {
      await handleIce(payload)
    }
  }

  function shouldRevisit (signal: CallSignal) {
    if (isConnected.value) return false
    return signal.type === 'ready' || signal.type === 'offer' || signal.type === 'answer'
  }

  async function processSignals (signals: CallSignal[]) {
    const newestSetupId = signals.reduce((max, signal) => (
      signal.type === 'ready' || signal.type === 'offer' || signal.type === 'answer'
        ? Math.max(max, signal.id)
        : max
    ), 0)
    for (const signal of signals) {
      if (signal.type === 'leave' && newestSetupId > signal.id) continue
      if (processedSignalIds.has(signal.id) && !shouldRevisit(signal)) continue
      try {
        await handleSignal(signal)
        processedSignalIds.add(signal.id)
        if (signal.id > lastProcessedId) lastProcessedId = signal.id
      } catch (error) {
        if (signal.type === 'ice-candidate') {
          processedSignalIds.add(signal.id)
          if (signal.id > lastProcessedId) lastProcessedId = signal.id
          continue
        }
        signalFailures.set(signal.id, (signalFailures.get(signal.id) ?? 0) + 1)
        callError.value = errorMessage(error, 'Could not finish connecting.')
        return
      }
    }
  }

  async function pollSignals () {
    if (pollRunning || ended) return
    pollRunning = true
    try {
      const signals = await fetchSignals(lastProcessedId > 0 ? lastProcessedId : undefined)
      await enqueue(async () => {
        if (signals.length) await processSignals(signals)
        await maybeOfferAgain()
      })
    } catch {
      // The next poll retries.
    } finally {
      pollRunning = false
    }
  }

  async function startCall () {
    if (isStarting.value || isCallActive.value) return
    const gen = ++generation
    isStarting.value = true
    ended = false
    callError.value = null
    peerLeft.value = false
    peerPresent.value = false
    videoRetries = 0
    currentOfferId = ''
    try {
      await getLocalStream()
      mySession = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `s-${Date.now()}-${Math.random().toString(16).slice(2)}`
      iceServers = withRelay(await getIceServers().catch(() => DEFAULT_ICE_SERVERS))
      if (!iceServers.length) iceServers = DEFAULT_ICE_SERVERS
      if (gen !== generation || ended) return
      isCallActive.value = true
      await sendSignal('ready', { sessionId: mySession })
      if (ended) {
        try {
          await sendSignal('leave', { sessionId: mySession })
        } catch {
          // The newer call replaces this one.
        }
        isCallActive.value = false
        return
      }
      if (gen !== generation) return
      readySent = true
      await pollSignals()
      pollTimer = setInterval(() => { void pollSignals() }, 700)
    } catch (error) {
      callError.value = errorMessage(error, 'Could not access the camera or microphone.')
      isCallActive.value = false
      readySent = false
      localStream.value?.getTracks().forEach(track => track.stop())
      localStream.value = null
    } finally {
      isStarting.value = false
    }
  }

  async function endCall () {
    if (ended) return
    ended = true
    const generationAtEnd = generation
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
    const sessionId = mySession
    const shouldLeave = readySent && sessionId
    readySent = false
    mySession = ''
    remoteSessionId = ''
    offeredForSession = null
    currentOfferId = ''
    lastProcessedId = 0
    processedSignalIds.clear()
    signalFailures.clear()
    closePeer()
    localStream.value?.getTracks().forEach(track => track.stop())
    localStream.value = null
    isCallActive.value = false
    isConnected.value = false
    peerPresent.value = false
    isStarting.value = false
    if (shouldLeave && generationAtEnd === generation) {
      try {
        await sendSignal('leave', { sessionId })
      } catch {
        // The other side drops the call when the connection closes.
      }
    }
  }

  function toggleMute () {
    isMuted.value = !isMuted.value
    localStream.value?.getAudioTracks().forEach((track) => {
      track.enabled = !isMuted.value
    })
  }

  async function toggleVideo () {
    if (!video) return
    const stream = localStream.value
    const pc = peerConnection.value
    if (!stream) return
    isVideoOff.value = !isVideoOff.value

    if (isVideoOff.value) {
      stream.getVideoTracks().forEach((track) => {
        track.stop()
        stream.removeTrack(track)
      })
      const sender = pc ? videoSenderOf(pc) : undefined
      if (sender) await sender.replaceTrack(null)
      return
    }

    try {
      const camera = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      const track = camera.getVideoTracks()[0]
      if (!track) throw new Error('No video track from the camera.')
      stream.addTrack(track)
      const sender = pc ? videoSenderOf(pc) : undefined
      if (sender) {
        await sender.replaceTrack(track)
      } else if (pc) {
        pc.addTrack(track, stream)
      }
      camera.getTracks().filter(item => item !== track).forEach(item => item.stop())
    } catch (error) {
      isVideoOff.value = true
      callError.value = errorMessage(error, 'Could not turn the camera back on.')
    }
  }

  onUnmounted(() => {
    void endCall()
  })

  return {
    localStream,
    remoteStream,
    remoteMediaReady,
    isCallActive,
    isStarting,
    isConnected,
    peerPresent,
    peerLeft,
    isMuted,
    isVideoOff,
    callError,
    connectionState,
    startCall,
    endCall,
    toggleMute,
    toggleVideo
  }
}
